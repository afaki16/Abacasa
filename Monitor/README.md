# abacasa-monitor

Cloudflare Worker: 5 dakikada bir Abacasa'yı kontrol eder, Telegram'a yazar (CanSayNo ile aynı bot ve sohbet; mesajlar `[ABACASA …]` önekli).

| Önek | Adres | Beklenen |
|---|---|---|
| `[ABACASA API]` | https://api.abacasa.app/health | 200 + `Healthy` |
| `[ABACASA WEB]` | https://app.abacasa.app/ | 200 + `<title>Abacasa` |
| `[ABACASA SİTE]` | https://abacasa.app/ | 200 + `Abacasa` |
| `[ABACASA TEST API]` | https://api-test.abacasa.app/health | 200 + `Healthy` (sessiz, 3 hata) |
| `[ABACASA TEST WEB]` | https://app-test.abacasa.app/ | 200 + `<title>Abacasa` (sessiz, 3 hata) |

- **DOWN:** prod'da art arda 2, test'te 3 başarısız kontrolde (test sessiz) bildirim (HTTP ≠ 200, beklenen metin yok, 10 sn zaman aşımı, TLS/bağlantı hatası). Kesinti boyunca tekrar yazmaz.
- **RECOVERED:** düzelince bir kez, kesinti süresiyle.
- **İzleme çalışıyor:** haftada bir (ilk çalıştırmada da). Gelmezse izleyici bozuktur.
- Durum KV'de (`STATE`, tek anahtar `state`), yalnızca değişince yazılır.

API'nin log'daki hataları (fail/crit) ve yeniden başlamaları ayrıca sunucudaki `deploy/alert/abacasa-alert.sh` ile bildirilir.

## Kurulum

```
cd Monitor
npm run deploy
npx wrangler@4.151.3 secret put TELEGRAM_BOT_TOKEN
npx wrangler@4.151.3 secret put TELEGRAM_CHAT_ID
npm run tail            # canlı log
```

Secret'lar repoya, `.dev.vars`'a ya da sohbete yazılmaz. Değerler sunucudaki `/root/.cansayno-alert` ile aynı.

## Kesinti testi

`wrangler.jsonc`'de bir adresi geçici olarak bozuk bir adrese çevir (ör. `/health-yok`) ve deploy et. 2 kontrol sonra (≤10 dk) DOWN gelir. Doğru adresi geri koyup deploy edince RECOVERED gelir.
