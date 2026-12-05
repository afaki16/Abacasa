namespace Abacasa.Application.Interfaces;

// Piyasa fiyatlarını (finans.truncgil.com today.json) çeker ve izinli anahtarları (MarketPriceSources) MarketPrices'a
// yazar: anahtar varsa günceller, yoksa ekler. Ağ ya da biçim hatasında istisna atar (arka plan işi loglayıp bir sonraki
// çalışmayı bekler; son bilinen değerler kalır). Yazılan kayıt sayısını döner.
public interface IMarketPriceFetcher
{
    Task<int> RefreshAsync(CancellationToken cancellationToken = default);
}
