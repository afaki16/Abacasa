using System;

namespace Abacasa.Domain.Entities;

// Piyasa fiyatı (finans.truncgil.com; altın, gümüş, döviz). Global: bütün haneler aynı fiyatı görür, hane verisi değildir
// (ITenantScoped değil; imha işi ve hane silme rutini dokunmaz). Anahtar başına tek canlı kayıt, her çekişte güncellenir.
// Yalnızca MarketPriceSources'taki anahtarlar yazılır. Fiyatlar 1 birimin TL karşılığıdır.
public class MarketPrice : BaseEntity
{
    public string Key { get; set; } = string.Empty;

    // Alış (bozdurulunca ele geçen; değerleme bununla yapılır)
    public decimal Buying { get; set; }

    public decimal Selling { get; set; }

    // Kaynağın güncelleme zamanı (İstanbul saatinden UTC'ye çevrilmiş)
    public DateTime SourceUpdatedAt { get; set; }

    // Son çekiş zamanı (UTC)
    public DateTime FetchedAt { get; set; }
}
