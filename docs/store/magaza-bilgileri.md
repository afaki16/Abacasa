# Abacasa — mağaza bilgileri (App Store / Google Play)

App Store Connect: uygulama Apple ID `6844613800`, SKU `abacasa-ios`, bundle `app.factech.abacasa`, Team `3RYL5R59LG`.
Fiyat: **ücretsiz**, uygulama içi satın alma yok. iPhone + iPad (`supportsTablet: true`).

## 1. Metinler (Türkçe, ana dil)

**Ad** (≤30): `Abacasa`
**Alt başlık** (≤30): `Aile ve ev bütçesi` (18)

**Tanıtım metni** (≤170, incelemesiz değiştirilebilir):
> Harcamaları, sabit ödemeleri, borçları ve bağışları ailenle tek yerde takip et. Sesli komutla ya da Siri'ye söyleyerek saniyeler içinde harcama ekle.

**Açıklama** (≤4000):

> Abacasa, aile ve ev bütçesini birlikte yönetmek için tasarlandı. Harcamalar, sabit ödemeler, taksitler, borçlar, bağışlar, araçlar, mülkler ve mal varlığı tek uygulamada; hanendeki herkes aynı tabloyu görür.
>
> HARCAMALAR
> • Kategori, ödeme aracı ve kişiye göre harcama kaydı
> • Sesli harcama: "dün markete 845 lira" de, Abacasa tutarı, tarihi ve kategoriyi anlasın
> • Siri: "Abacasa'ya harcama ekle" ile uygulamayı açmadan kayıt
> • Yemek kartı harcamaları ayrı tutulur, toplamları şişirmez
>
> SABİT ÖDEMELER VE TAKSİTLER
> • Kira, fatura, abonelik ve taksit planları
> • Hangi ayın ödendiği kayıtlardan otomatik çıkar
>
> BORÇLAR
> • TL, dolar, euro ve çeyrek altın cinsinden borç ve geri ödemeler
> • Güncel kurla TL karşılığı
>
> BAĞIŞLAR
> • Bağış kaydı, yıllık hedefler ve emanet fonlar
>
> ARAÇ VE MÜLK
> • Muayene, sigorta, vergi ve bakım hatırlatmaları
> • Kira, sözleşme, DASK ve konut sigortası takibi
>
> MAL VARLIĞI
> • Altın, gümüş, döviz ve nakit; piyasa fiyatlarıyla değer
>
> AİLEYLE BİRLİKTE
> • Birden fazla hane; aile üyelerini davet et (yönetici ve üye rolleri)
> • Özet ve yıllık gelir-gider tablosu
> • Excel'e dışa aktarma, açık ve koyu tema, Türkçe ve İngilizce
>
> Web'den de kullanabilirsin: app.abacasa.app
> Abacasa bir FacTech ürünüdür. Sorun ve önerilerin için: info@factech.app

**Anahtar kelimeler** (≤100, virgülle, boşluksuz; adı ve kategoriyi tekrarlama):
`bütçe,harcama,gider,aile,ev,borç,taksit,fatura,kira,bağış,altın,döviz,birikim,hesap,masraf,cüzdan` (97)

**Destek URL'si:** https://abacasa.app
**Pazarlama URL'si:** https://abacasa.app
**Gizlilik politikası URL'si:** https://app.abacasa.app/legal/privacy
**Telif hakkı:** `2026 FacTech`

## 2. Sınıflandırma

- **Kategori:** Finans (birincil), Verimlilik (ikincil)
- **Yaş derecelendirmesi:** anketteki her soruya "Yok / Hayır" → **4+**. (Kumar, şiddet, kullanıcılar arası
  serbest iletişim, web tarayıcısı yok; yasal metinler uygulama içi tarayıcıda açılır.)
- **Şifreleme (Export Compliance):** `usesNonExemptEncryption: false` (app.config.ts) — soru gelmez.
- **Content Rights:** üçüncü taraf içerik yok.

## 3. App Privacy (Uygulama Gizliliği) cevapları

İzleme (tracking): **Hayır.** Reklam yok, üçüncü taraf analiz yok (Sentry DSN boş → kapalı).

| Veri türü | Toplanıyor | Kullanıcıya bağlı | Amaç |
|---|---|---|---|
| İletişim bilgisi → Ad | Evet | Evet | Uygulama işlevi |
| İletişim bilgisi → E-posta adresi | Evet | Evet | Uygulama işlevi |
| Finansal bilgi → Diğer finansal bilgiler (harcama, borç, bağış kayıtları) | Evet | Evet | Uygulama işlevi |
| Kullanıcı içeriği → Fotoğraflar (profil fotoğrafı, isteğe bağlı) | Evet | Evet | Uygulama işlevi |
| Tanımlayıcılar → Kullanıcı kimliği | Evet | Evet | Uygulama işlevi |

Ses: konuşma cihazın/Apple'ın konuşma tanıyıcısında yazıya çevrilir, ses kaydı Abacasa'ya gelmez; cümle
uygulamada çözümlenir ve yalnızca oluşan harcama kaydı sunucuya gider (finansal bilgi kapsamında).

## 4. İnceleme notları (App Review Information)

- **Demo hesap:** e-posta / şifre App Store Connect'e girilir (repoda tutulmaz). Hane "Demo Ev", örnek veriyle.
- **İletişim:** Ahmet Alperen Fakı, info@factech.app
- **Not (İngilizce):**

> Abacasa is a household budget app. Sign in with the demo account above; it belongs to a sample household with
> example expenses, recurring payments, debts and donations.
> Voice expense: on the Expenses screen tap the microphone button and say e.g. "markete 845 lira" (the app's
> language is Turkish; English works with the device language set to English: "groceries 845 lira").
> Siri: after opening the app once while signed in, say "Add an expense in Abacasa" / "Abacasa'ya harcama ekle".
> Account deletion: Profile › Delete account.
> The app has no in-app purchases, ads or third-party sign-in.

## 5. Ekran görüntüleri

- **iPhone 6.9"** (1320×2868 ya da 1290×2796): 3–10 adet. iPhone 14 Pro Max'ten alınan 1290×2796 kabul edilir.
- **iPad 13"** (2064×2752 ya da 2048×2732): 3–10 adet (iPad desteği açık olduğu için zorunlu).
- Sıra önerisi: Özet · Harcamalar · Sesli harcama · Sabit ödemeler · Borçlar · Bağışlar.
- Gerçek veri görünmemeli: demo hesapla alınır.
