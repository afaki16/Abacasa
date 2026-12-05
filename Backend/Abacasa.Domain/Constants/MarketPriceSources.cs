using Abacasa.Domain.Common.Enums;
using System;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Domain.Constants;

/// <summary>
/// Otomatik varlık fiyatlarının izinli kaynakları (finans.truncgil.com today.json anahtarları). Yalnızca bu anahtarlar
/// MarketPrices'a yazılır ve AssetPrice.MarketSource olarak seçilebilir. Liste sırası /api/asset-prices/sources sırasıdır.
/// </summary>
public static class MarketPriceSources
{
    public sealed record Source(string Key, AssetUnit Unit, string NameTr, string NameEn);

    public static readonly IReadOnlyList<Source> All = new[]
    {
        new Source("gram-altin", AssetUnit.Gram, "Gram altın (24 ayar)", "Gram gold (24k)"),
        new Source("gram-has-altin", AssetUnit.Gram, "Has altın (gram)", "Fine gold (gram)"),
        new Source("22-ayar-bilezik", AssetUnit.Gram, "22 ayar bilezik (gram)", "22k bracelet gold (gram)"),
        new Source("18-ayar-altin", AssetUnit.Gram, "18 ayar altın (gram)", "18k gold (gram)"),
        new Source("14-ayar-altin", AssetUnit.Gram, "14 ayar altın (gram)", "14k gold (gram)"),
        new Source("ceyrek-altin", AssetUnit.Piece, "Çeyrek altın", "Quarter gold coin"),
        new Source("yarim-altin", AssetUnit.Piece, "Yarım altın", "Half gold coin"),
        new Source("tam-altin", AssetUnit.Piece, "Tam altın", "Full gold coin"),
        new Source("cumhuriyet-altini", AssetUnit.Piece, "Cumhuriyet altını", "Republic gold coin"),
        new Source("ata-altin", AssetUnit.Piece, "Ata altın", "Ata gold coin"),
        new Source("ikibucuk-altin", AssetUnit.Piece, "İki buçukluk altın", "2.5 gold coin"),
        new Source("besli-altin", AssetUnit.Piece, "Beşli altın", "5 gold coin"),
        new Source("gremse-altin", AssetUnit.Piece, "Gremse altın", "Gremse gold coin"),
        new Source("gumus", AssetUnit.Gram, "Gümüş (gram)", "Silver (gram)"),
        new Source("SAR", AssetUnit.Unit, "Suudi riyali", "Saudi riyal"),
        new Source("GBP", AssetUnit.Unit, "İngiliz sterlini", "British pound"),
        new Source("CHF", AssetUnit.Unit, "İsviçre frangı", "Swiss franc"),
        new Source("AED", AssetUnit.Unit, "BAE dirhemi", "UAE dirham"),
        new Source("KWD", AssetUnit.Unit, "Kuveyt dinarı", "Kuwaiti dinar")
    };

    private static readonly Dictionary<string, Source> ByKey = All.ToDictionary(s => s.Key, StringComparer.Ordinal);

    // Anahtar büyük/küçük harfe duyarlıdır (kaynaktaki yazımla aynı)
    public static Source? Find(string? key) =>
        key != null && ByKey.TryGetValue(key, out var source) ? source : null;

    public static bool IsAllowed(string? key) => Find(key) != null;
}
