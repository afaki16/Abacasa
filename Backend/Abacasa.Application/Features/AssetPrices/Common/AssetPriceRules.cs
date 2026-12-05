using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Constants;
using Abacasa.Domain.Entities;
using AutoMapper;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.AssetPrices.Common;

public static class AssetPriceRules
{
    // İstekteki alanları kayda yazar. Otomatikte birim kaynağın birimine zorlanır, Price/PriceDate boş saklanır;
    // elle kayıtta fiyat yoksa tarih de tutulmaz.
    public static void Apply(AssetPrice price, IAssetPriceFields request)
    {
        price.Name = request.Name.Trim();

        var source = string.IsNullOrWhiteSpace(request.MarketSource) ? null : MarketPriceSources.Find(request.MarketSource.Trim());
        if (source != null)
        {
            price.MarketSource = source.Key;
            price.Unit = source.Unit;
            price.Price = null;
            price.PriceDate = null;
        }
        else
        {
            price.MarketSource = null;
            price.Unit = request.Unit;
            price.Price = request.Price;
            price.PriceDate = request.Price.HasValue ? request.PriceDate : null;
        }
    }

    // DTO'lar: etkin fiyat/tarih (otomatikte piyasadan), güncelleme zamanı ve bağlı varlık sayısı (toplu sorgularla)
    public static async Task<List<AssetPriceDto>> ToDtosAsync(IUnitOfWork unitOfWork, IMapper mapper, IReadOnlyCollection<AssetPrice> prices)
    {
        var market = await EffectiveAssetPrice.LoadMarketAsync(unitOfWork, prices);
        var counts = await unitOfWork.AssetPrices.GetAssetCountsAsync(prices.Select(p => p.Id));

        var dtos = new List<AssetPriceDto>(prices.Count);
        foreach (var price in prices)
        {
            var dto = mapper.Map<AssetPriceDto>(price);
            var effective = EffectiveAssetPrice.Resolve(price, market);
            dto.Price = effective.Price;
            dto.PriceDate = effective.PriceDate;
            dto.UpdatedAt = effective.UpdatedAt;
            dto.AssetCount = counts.GetValueOrDefault(price.Id);
            dtos.Add(dto);
        }
        return dtos;
    }
}
