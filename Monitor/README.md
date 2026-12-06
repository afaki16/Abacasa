# abacasa-monitor

Cloudflare Worker: 5 dakikada bir Abacasa'yı kontrol eder, Telegram'a yazar (CanSayNo ile aynı bot ve sohbet; mesajlar `[ABACASA …]` önekli).

| Önek | Adres | Beklenen |
|---|---|---|
| `[ABACASA API]` | https://api.abacasa.app/health | 200 + `Healthy` |
| `[ABACASA WEB]` | https://app.abacasa.app/ | 200 + `<title>Abacasa` |
| `[ABACASA SİTE]` | https://abacasa.app/ | 200 + `Abacasa` |

- **DOWN:** art arda 2 başarısız kontrolde sesli bildirim (HTTP ≠ 200, beklenen metin yok, 10 sn zaman aşımı, TLS/bağlantı hatası). Kesinti boyunca tekrar yazmaz.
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
