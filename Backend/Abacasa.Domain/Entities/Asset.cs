using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;

namespace Abacasa.Domain.Entities;

// Mal varlığı kalemi (nakit/döviz, altın, gümüş, mücevher, diğer). TL karşılığı saklanmaz, değerlemeye göre hesaplanır.
// Değerlemeye ait olmayan alanlar (Currency, AssetPriceId, Unit, ManualValue) kaydedilirken boşaltılır.
// Hiçbir harcama, bütçe ya da özet toplamına girmez.
public class Asset : BaseAuditableEntity, ITenantScoped
{
    public int TenantId { get; set; }
    public string Name { get; set; } = string.Empty;

    public AssetKind Kind { get; set; }

    // Boşsa varlık hanenin ortak varlığıdır
    public int? OwnerPersonId { get; set; }
    public Person? OwnerPerson { get; set; }

    public AssetValuation Valuation { get; set; }

    // Yalnızca Valuation = Currency
    public Currency? Currency { get; set; }

    // Yalnızca Valuation = Price
    public int? AssetPriceId { get; set; }
    public AssetPrice? AssetPrice { get; set; }

    // Currency: o para biriminden miktar (QuarterGold çeyrek adedi); Price: fiyatın biriminde; Manual: bilgi amaçlı
    public decimal Quantity { get; set; }

    // Yalnızca Valuation = Manual
    public AssetUnit? Unit { get; set; }
    public decimal? ManualValue { get; set; }

    public string? Note { get; set; }

    public Asset()
    {
        Kind = AssetKind.Cash;
        Valuation = AssetValuation.Currency;
    }
}
