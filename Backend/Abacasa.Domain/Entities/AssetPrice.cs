using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;

namespace Abacasa.Domain.Entities;

// Hanenin elle girdiği varlık fiyat listesi (ör. "Cumhuriyet altını" adet, "Gümüş" gram). Price 1 birimin TL fiyatıdır.
public class AssetPrice : BaseAuditableEntity, ITenantScoped
{
    public int TenantId { get; set; }
    public string Name { get; set; } = string.Empty;

    public AssetUnit Unit { get; set; }

    // Boşsa fiyat henüz girilmedi; doluysa PriceDate zorunlu. Otomatik fiyatta ikisi de boş saklanır.
    public decimal? Price { get; set; }
    public DateOnly? PriceDate { get; set; }

    // Otomatik fiyat kaynağı (MarketPriceSources anahtarı). Doluysa birim kaynağın birimidir; etkin fiyat
    // MarketPrice.Buying, etkin tarih SourceUpdatedAt'in İstanbul tarihi. Boşsa fiyat elle girilir.
    public string? MarketSource { get; set; }

    public AssetPrice()
    {
        Unit = AssetUnit.Piece;
    }
}
