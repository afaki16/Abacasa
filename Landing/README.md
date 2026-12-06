# Abacasa tanıtım sayfası (abacasa.app)

Derleme gerektirmeyen statik site: `index.html`, `styles.css`, `main.js`, `assets/`. Klasör olduğu gibi herhangi bir
statik sunucuya (Nginx, Caddy, Cloudflare Pages…) konur.

- **Dil:** Türkçe metin HTML'dedir; İngilizce `main.js` içindeki `EN` sözlüğündedir. Yeni metin eklerken öğeye
  `data-i18n="anahtar"` (öznitelik için `data-i18n-attr="content:anahtar"`) ver ve anahtarı `EN`'e ekle.
  Seçim sırası: `?lang=en|tr` → kayıtlı tercih → tarayıcı dili.
- **Uygulama bağlantıları:** `data-app="/yol"` taşıyan bağlantılar `main.js`'teki `APP_URL`
  (`https://app.abacasa.app`) ile kurulur. Web uygulamasının adresi değişirse yalnızca orayı güncelle.
- **Mağaza rozetleri:** Uygulamalar yayınlanınca `index.html`'deki "Yakında" rozetlerini mağaza bağlantılarıyla değiştir.
- **Yazı tipi:** Inter, yerel dosyalardan (`assets/fonts`, SIL OFL lisansı `OFL.txt`); dış kaynağa istek atılmaz.

Yerelde bakmak için: `npx serve Landing` ya da herhangi bir statik sunucu.

- **SEO/AEO:** başlık, açıklama, canonical/hreflang, Open Graph ve Twitter kartı; JSON-LD (FacTech Organization, WebSite, SoftwareApplication, FAQPage). FAQPage metni görünen SSS ile aynı olmalı: SSS değişince JSON-LD'yi de güncelle. `robots.txt`, `sitemap.xml` ve yapay zekâ motorları için `llms.txt`.
- **Kimlik:** Abacasa bir FacTech ürünüdür; iletişim adresi info@factech.app.
- **Yayın:** Cloudflare Workers statik site (`wrangler.jsonc`, Worker `abacasa-landing`). `main`'e `Landing/` değişikliği push'lanınca GitHub (`.github/workflows/landing.yml`) yayınlar; elle: bu klasörde `npx wrangler@4.151.3 deploy`. `_headers` güvenlik başlıklarını verir; `.assetsignore` yayına girmeyen dosyalar.
