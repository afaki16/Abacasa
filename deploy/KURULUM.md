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
- **API:** `main`'e push → imaj derlenir → VPS: `cd /opt/apps/abacasa/prod && docker compose pull api && docker compose up -d api`
  (migration açılışta otomatik). Önce yedek: `docker exec postgres pg_dump -U postgres -Fc -d abacasa_prod > /opt/backups/predeploy/abacasa_prod-$(date -u +%F_%H%M).dump`
- **Web:** önce yereldeki `nuxi dev` süreçlerini kapat (açıkken derleme geliştirme dosyalarına bakan bir sayfa üretir, sitede /_nuxt/@vite/client 404 verir). LOKAL `cd Frontend && rm -rf .nuxt .output && API_BASE_URL=https://api.abacasa.app npm run build`, çıktıda `@vite/client` geçmemeli, `.output` içeriği VPS `web/`'e
  (`tar -czf - -C .output . | ssh contabo "cd /opt/apps/abacasa/prod/web && tar -xzf - --no-same-owner"`), sonra
  `docker compose restart web`.
- **Landing:** `Landing/` içeriği (README hariç) VPS `landing/`'e; yeniden başlatma gerekmez.
- **Caddy:** site dosyası değişince `docker exec caddy caddy reload --config /etc/caddy/Caddyfile`.

## İlk kurulum (2026-12-05)
1. `create-app-db.sh abacasa_prod`, `.env` sunucuda üretildi (SMTP değerleri CanSayNo prod'dan).
2. Yerel veri düz SQL dökümüyle (yerel PG 17 → sunucu PG 16) `SET ROLE abacasa_prod` altında yüklendi.
3. superadmin şifresi yenilendi; admin@/user@/demo-admin@ ve Demo hanesi API ile silindi; oturumlar temizlendi.
