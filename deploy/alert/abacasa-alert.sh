#!/usr/bin/env bash
# abacasa-alert — Abacasa prod API hata uyarısı. Cron: her 5 dakikada bir (/etc/cron.d/abacasa-alert).
# CanSayNo'nun cansayno-alert.sh'ının sadeleştirilmiş eşi; Telegram bot'u ve sohbeti ortak, mesajlar
# "[ABACASA API]" önekli. Son tam 5 dakikalık penceredeki log satırlarını YALNIZCA SAYAR; log içeriği
# hiçbir yere taşınmaz (mesajda yalnızca sayılar ve saat; log metni, token, e-posta YOK).
#
#   fail/crit : .NET log seviyesi başlık satırları (^fail: / ^crit:) — beklenmeyen 500'ler dahil
#   yeniden başlama / kapalı : container durumu (docker inspect). Deploy da "yeniden başladı" yazar.
#
# Gizli değerler CanSayNo ile ortak: /root/.cansayno-alert (600): TELEGRAM_BOT_TOKEN=..., TELEGRAM_CHAT_ID=...
# Token komut satırına girmez (curl yapılandırması stdin'den), ps'te görünmez.
# Deneme: FAIL_MIN=0 STATE_DIR=$(mktemp -d) /opt/platform/bin/abacasa-alert.sh
# Haftalık "çalışıyor" mesajı: abacasa-alert.sh --heartbeat (Pazartesi 09:00 TR)

set -euo pipefail

CONTAINER="abacasa-prod-api"
SECRETS="/root/.cansayno-alert"
STATE_DIR="${STATE_DIR:-/var/lib/abacasa-alert}"
WINDOW=300                       # saniye
FAIL_MIN="${FAIL_MIN:-1}"        # fail+crit >= bu → uyarı
COOLDOWN=1800                    # iki uyarı arası en az 30 dk; arada bastırılanlar sonraki mesajda
LABEL="[ABACASA API]"

exec 9>/run/abacasa-alert.lock
flock -n 9 || exit 0
mkdir -p "$STATE_DIR"
chmod 700 "$STATE_DIR"

tr_time() { TZ=Europe/Istanbul date -d "@$1" +%H:%M; }

send() {
  local token chat
  token=$(sed -n 's/^TELEGRAM_BOT_TOKEN=//p' "$SECRETS")
  chat=$(sed -n 's/^TELEGRAM_CHAT_ID=//p' "$SECRETS")
  [ -n "$token" ] && [ -n "$chat" ] || { echo "$(date -Is) secrets eksik"; return 1; }
  curl -sS -m 15 -o /dev/null -w '%{http_code}' -K - \
    --data-urlencode "chat_id=${chat}" --data-urlencode "text=$1" <<CURLCFG
url = "https://api.telegram.org/bot${token}/sendMessage"
CURLCFG
}

running=$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || echo missing)

if [ "${1:-}" = "--heartbeat" ]; then
  state=$([ "$running" = "true" ] && echo "API çalışıyor" || echo "API ÇALIŞMIYOR (durum: $running)")
  code=$(send "$LABEL Uyarı betiği çalışıyor ✓ · $state · $(TZ=Europe/Istanbul date '+%d.%m %H:%M')") || true
  echo "$(date -Is) heartbeat http=${code:-?}"
  exit 0
fi

# Tam dakikaya hizalı pencere: ardışık çalışmalar boşluksuz ve örtüşmesiz.
END=$(( $(date +%s) / 60 * 60 ))
START=$(( END - WINDOW ))

started=$(docker inspect -f '{{.State.StartedAt}}' "$CONTAINER" 2>/dev/null || echo -)

fail=0; crit=0
if [ "$running" = "true" ]; then
  counts=$(docker logs --since "$START" --until "$END" "$CONTAINER" 2>&1 \
    | awk '/^fail: /{f++} /^crit: /{c++} END{printf "%d %d", f, c}') || counts="0 0"
  read -r fail crit <<<"$counts"
fi

prev_started=$(cat "$STATE_DIR/started" 2>/dev/null || echo "$started")
echo "$started" > "$STATE_DIR/started"

lines=()
[ "$running" != "true" ] && lines+=("API çalışmıyor (durum: $running)")
[ "$running" = "true" ] && [ "$started" != "$prev_started" ] && lines+=("API yeniden başladı")
[ $(( fail + crit )) -ge "$FAIL_MIN" ] && lines+=("fail $fail · crit $crit")

if [ ${#lines[@]} -eq 0 ]; then
  exit 0
fi

now=$(date +%s)
last=$(cat "$STATE_DIR/last_sent" 2>/dev/null || echo 0)
suppressed=$(cat "$STATE_DIR/suppressed" 2>/dev/null || echo 0)
if [ $(( now - last )) -lt "$COOLDOWN" ]; then
  echo $(( suppressed + 1 )) > "$STATE_DIR/suppressed"
  echo "$(date -Is) bastırıldı fail=$fail crit=$crit"
  exit 0
fi

msg="$LABEL $(tr_time "$START")–$(tr_time "$END")"
for l in "${lines[@]}"; do msg+=$'\n'"$l"; done
[ "$suppressed" -gt 0 ] && msg+=$'\n'"(önceki 30 dk'da $suppressed uyarı daha)"

if code=$(send "$msg") && [ "$code" = "200" ]; then
  echo "$now" > "$STATE_DIR/last_sent"
  echo 0 > "$STATE_DIR/suppressed"
  echo "$(date -Is) gönderildi fail=$fail crit=$crit"
else
  echo "$(date -Is) gönderilemedi http=${code:-?} fail=$fail crit=$crit"
fi
