using Abacasa.Domain.Common.Enums;
using System;

namespace Abacasa.Application.Features.AssetPrices.Dtos;

// Fiyat kaydı ekleme ve güncelleme için ortak gövde
public class SaveAssetPriceDto
{
    public string Name { get; set; } = string.Empty;
    public AssetUnit Unit { get; set; }
    /// Otomatik fiyat kaynağı (MarketPriceSources anahtarı); doluysa birim kaynağa zorlanır, price/priceDate yok sayılır
    public string? MarketSource { get; set; }
    public decimal? Price { get; set; }
    public DateOnly? PriceDate { get; set; }
}

public class AssetPriceDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public AssetUnit Unit { get; set; }
    /// Etkin fiyat: 1 birimin TL fiyatı (otomatikte piyasa alış fiyatı); boşsa henüz girilmedi / piyasa kaydı yok
    public decimal? Price { get; set; }
    /// Etkin tarih (otomatikte piyasa güncelleme zamanının İstanbul tarihi)
    public DateOnly? PriceDate { get; set; }
    /// Bağlı canlı varlık sayısı (handler'da doldurulur)
    public int AssetCount { get; set; }
    public DateTime CreatedDate { get; set; }
    /// Otomatik fiyat kaynağı (MarketPriceSources anahtarı); boşsa elle fiyat
    public string? MarketSource { get; set; }
    /// Otomatikte piyasanın güncelleme zamanı (UTC); elle kayıtta null
    public DateTime? UpdatedAt { get; set; }
}

// Otomatik fiyat kaynağı (/api/asset-prices/sources); piyasa kaydı yoksa Buying/Selling/UpdatedAt null
public class AssetPriceSourceDto
{
    public string Key { get; set; } = string.Empty;
    /// İstek diline göre (TR/EN)
    public string Name { get; set; } = string.Empty;
    public AssetUnit Unit { get; set; }
    public decimal? Buying { get; set; }
    public decimal? Selling { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
