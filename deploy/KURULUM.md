# Canlı sunucu (abacasa.app)

Abacasa, Contabo VPS'teki ortak platformun (Caddy + PostgreSQL 16, `edge`/`data` ağları, günlük ve R2 yedekleri)
üzerinde çalışır. Sunucu ve platform **infra** reposunda: `C:\Users\Hp\Desktop\Projects\infra` — sunucuda iş yapmadan
önce oradaki `CLAUDE.md`'yi oku. Bu klasörde yalnızca Abacasa'ya ait olanlar var.

| Adres | Ne | Nerede |
|---|---|---|
| `abacasa.app` | Tanıtım sayfası (`Landing/`, statik) | Cloudflare Worker `abacasa-landing` |
| `app.abacasa.app` | Web uygulaması — prod (Nuxt, Nitro sunucusu CSP başlıklarını verir) | `abacasa-prod-web` |
| `api.abacasa.app` | API — prod | `abacasa-prod-api` |
| `app-test.abacasa.app` | Web uygulaması — test (`develop`) | `abacasa-test-web` |
| `api-test.abacasa.app` | API — test (`develop`, Staging: Swagger açık) | `abacasa-test-api` |

Sunucu klasörleri `/opt/apps/abacasa/{prod,test}`: aynı `compose.yml` (repo `deploy/compose.yml`), `.env` (600),
`data-protection/` ve `uploads/` (sahibi 1654). prod'da `superadmin-password.txt`, test'te `initial-passwords.txt` (600).
Veritabanları `abacasa_prod`, `abacasa_test` (aynı adlı roller; test boş başladı, gerçek veri kopyalanmaz).
Caddy siteleri: `/opt/platform/caddy/sites/abacasa-{prod,test}.caddy` (repo `deploy/caddy/`).

## DNS (Cloudflare › abacasa.app)
`app`, `api`, `app-test`, `api-test` → A `167.86.89.232`, **DNS only (gri bulut)**; sertifika HTTP-01 ile alınır.
`abacasa.app` (`@`) Worker'ın özel alan adı (Cloudflare kendisi yönetir).

## Dallar ve güncelleme
- **`develop` → test, `main` → prod.** Push'ta `.github/workflows/deploy.yml`: imajlar `abacasa-api:sha-<commit>` ve
  ortama özel `abacasa-web-<prod|test>:sha-<commit>` (web, API adresini derlemeye gömer: prod `https://api.abacasa.app`,
  test `https://api-test.abacasa.app`; çıktıda `@vite/client` varsa derleme düşer). Ardından GitHub, kısıtlı `deploy`
  kullanıcısıyla `abacasa <prod|test> sha-<commit>` çağırır (infra › platform/deploy). deploy-app (prod'da önce pg_dump,
  `/opt/backups/predeploy`, son 10) imajları çeker, API `/health`'i ve web adresini bekler; sağlıksızsa api ve web birlikte
  önceki sürüme döner. Migration açılışta otomatik. Log: `/var/log/deploy.log`. Repo secret'ları: `DEPLOY_SSH_KEY`
  (Abacasa'ya özel anahtar), `DEPLOY_KNOWN_HOSTS`. Elle: `sudo /usr/local/bin/deploy-app abacasa <prod|test> sha-<40 hex>`.
- **Tanıtım sitesi:** `main`'e `Landing/` değişikliği → `.github/workflows/landing.yml` → `wrangler deploy`
  (secret `CLOUDFLARE_API_TOKEN`). Test ortamı yok.
- **Caddy:** site dosyası değişince `docker exec caddy caddy reload --config /etc/caddy/Caddyfile`.

## İzleme
- **Kesinti:** Cloudflare Worker `Monitor/` (abacasa-monitor) → prod API, web ve site 5 dk'da bir (test: sessiz bildirim); Telegram (CanSayNo bot'u, `[ABACASA …]` önekli).
- **Hata uyarısı (yalnızca prod):** `/opt/platform/bin/abacasa-alert.sh` + `/etc/cron.d/abacasa-alert` (kaynak: `deploy/alert/`). 5 dk'da bir son 5 dakikadaki `fail`+`crit` ≥ 1, API yeniden başladı/kapalı → `[ABACASA API]` mesajı, yalnızca sayı ve saat; en fazla 30 dk'da bir. Pazartesi 09:00 TR "çalışıyor". Gizli değerler `/root/.cansayno-alert` (ortak). Log `/var/log/abacasa-alert.log`. Deneme: `FAIL_MIN=0 STATE_DIR=$(mktemp -d) /opt/platform/bin/abacasa-alert.sh`.

## İlk kurulum (2026-12-05)
1. `create-app-db.sh abacasa_prod`, `.env` sunucuda üretildi (SMTP değerleri CanSayNo prod'dan).
2. Yerel veri düz SQL dökümüyle (yerel PG 17 → sunucu PG 16) `SET ROLE abacasa_prod` altında yüklendi.
3. superadmin şifresi yenilendi; admin@/user@/demo-admin@ ve Demo hanesi API ile silindi; oturumlar temizlendi.
