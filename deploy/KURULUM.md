# Canlı sunucu (abacasa.app)

Abacasa, Contabo VPS'teki ortak platformun (Caddy + PostgreSQL 16, `edge`/`data` ağları, günlük ve R2 yedekleri)
üzerinde çalışır. Sunucu ve platform **infra** reposunda: `C:\Users\Hp\Desktop\Projects\infra` — sunucuda iş yapmadan
önce oradaki `CLAUDE.md`'yi oku. Bu klasörde yalnızca Abacasa'ya ait olanlar var.

| Adres | Ne | Container |
|---|---|---|
| `abacasa.app` | Tanıtım sayfası (`Landing/`, statik) | `abacasa-prod-landing` |
| `app.abacasa.app` | Web uygulaması (Nuxt, Nitro sunucusu CSP başlıklarını verir) | `abacasa-prod-web` |
| `api.abacasa.app` | API (`ghcr.io/afaki16/abacasa-api:latest`, `main` push'unda derlenir) | `abacasa-prod-api` |

Sunucu klasörü `/opt/apps/abacasa/prod`: `compose.yml`, `.env` (600), `data-protection/` ve `uploads/` (sahibi 1654),
`web/` (Nuxt `.output`), `landing/`, `superadmin-password.txt` (600). Veritabanı `abacasa_prod` (aynı adlı rol).
Caddy sitesi: `/opt/platform/caddy/sites/abacasa-prod.caddy`.

## DNS (Cloudflare › abacasa.app)
`@`, `app`, `api` → A `167.86.89.232`, **DNS only (gri bulut)**; sertifika HTTP-01 ile alınır.

## Güncelleme
- **API (otomatik):** `main`'e push → imaj `sha-<commit>` + `latest` → GitHub, kısıtlı `deploy` kullanıcısıyla `abacasa prod sha-<commit>` çağırır (infra › platform/deploy). deploy-app önce pg_dump alır (`/opt/backups/predeploy`, son 10), imajı çeker, `https://api.abacasa.app/health`'i bekler; sağlıksızsa önceki sürüme döner. Migration açılışta otomatik. Log: `/var/log/deploy.log`. Repo secret'ları: `DEPLOY_SSH_KEY` (Abacasa'ya özel anahtar), `DEPLOY_KNOWN_HOSTS`. Elle: `sudo /usr/local/bin/deploy-app abacasa prod sha-<40 hex>`.
- **Web:** önce yereldeki `nuxi dev` süreçlerini kapat (açıkken derleme geliştirme dosyalarına bakan bir sayfa üretir, sitede /_nuxt/@vite/client 404 verir). LOKAL `cd Frontend && rm -rf .nuxt .output && API_BASE_URL=https://api.abacasa.app npm run build`, çıktıda `@vite/client` geçmemeli, `.output` içeriği VPS `web/`'e
  (`tar -czf - -C .output . | ssh contabo "cd /opt/apps/abacasa/prod/web && tar -xzf - --no-same-owner"`), sonra
  `docker compose restart web`.
- **Landing:** `Landing/` içeriği (README hariç) VPS `landing/`'e; yeniden başlatma gerekmez.
- **Caddy:** site dosyası değişince `docker exec caddy caddy reload --config /etc/caddy/Caddyfile`.

## İzleme
- **Kesinti:** Cloudflare Worker `Monitor/` (abacasa-monitor) → API, web ve site 5 dk'da bir; Telegram (CanSayNo bot'u, `[ABACASA …]` önekli).
- **Hata uyarısı:** `/opt/platform/bin/abacasa-alert.sh` + `/etc/cron.d/abacasa-alert` (kaynak: `deploy/alert/`). 5 dk'da bir son 5 dakikadaki `fail`+`crit` ≥ 1, API yeniden başladı/kapalı → `[ABACASA API]` mesajı, yalnızca sayı ve saat; en fazla 30 dk'da bir. Pazartesi 09:00 TR "çalışıyor". Gizli değerler `/root/.cansayno-alert` (ortak). Log `/var/log/abacasa-alert.log`. Deneme: `FAIL_MIN=0 STATE_DIR=$(mktemp -d) /opt/platform/bin/abacasa-alert.sh`.

## İlk kurulum (2026-12-05)
1. `create-app-db.sh abacasa_prod`, `.env` sunucuda üretildi (SMTP değerleri CanSayNo prod'dan).
2. Yerel veri düz SQL dökümüyle (yerel PG 17 → sunucu PG 16) `SET ROLE abacasa_prod` altında yüklendi.
3. superadmin şifresi yenilendi; admin@/user@/demo-admin@ ve Demo hanesi API ile silindi; oturumlar temizlendi.
