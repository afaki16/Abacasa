using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.AssetPrices.Common;

// Fiyat kaydının etkin fiyatı: elle kayıtta Price/PriceDate; otomatik kayıtta (MarketSource dolu) piyasa kaydının
// alış fiyatı ve SourceUpdatedAt'in İstanbul tarihi. Piyasa kaydı yoksa fiyat null.
public static class EffectiveAssetPrice
{
    public readonly record struct Value(decimal? Price, DateOnly? PriceDate, DateTime? UpdatedAt);

    // Türkiye saati UTC+3 (yaz saati uygulanmıyor)
    public static DateOnly IstanbulDate(DateTime utc) => DateOnly.FromDateTime(utc.AddHours(3));

    // Verilen fiyat kayıtlarının otomatik kaynaklarının piyasa kayıtları, anahtara göre (tek sorgu)
    public static async Task<Dictionary<string, MarketPrice>> LoadMarketAsync(IUnitOfWork unitOfWork, IEnumerable<AssetPrice?> prices)
    {
        var keys = prices
            .Where(p => p?.MarketSource != null)
            .Select(p => p!.MarketSource!)
            .Distinct()
            .ToList();
        if (keys.Count == 0)
            return new Dictionary<string, MarketPrice>(StringComparer.Ordinal);

        return (await unitOfWork.MarketPrices.GetByKeysReadOnlyAsync(keys))
            .GroupBy(p => p.Key)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);
    }

    public static Value Resolve(AssetPrice price, IReadOnlyDictionary<string, MarketPrice> market)
    {
        if (price.MarketSource == null)
            return new Value(price.Price, price.Price.HasValue ? price.PriceDate : null, null);

        return market.TryGetValue(price.MarketSource, out var m)
            ? new Value(m.Buying, IstanbulDate(m.SourceUpdatedAt), DateTime.SpecifyKind(m.SourceUpdatedAt, DateTimeKind.Utc))
            : new Value(null, null, null);
    }
}
