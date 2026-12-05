using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Application.Features.ExchangeRates.Common;
using Abacasa.Application.Features.ExchangeRates.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.Assets.Common;

// Varlık değerlemesi (saklanmaz, bugünün tarihiyle hesaplanır):
// Currency → TRY için 1, diğerleri güncel kur (CurrentRates); Price → fiyat listesindeki fiyat; Manual → elle değer.
public static class AssetValuationRules
{
    // Bugün Türkiye saatine göre (UTC+3, yaz saati uygulanmıyor)
    public static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(3));

    // Verilen varlıkların kurla değerlenen yabancı birimlerinin bugün geçerli kurları (CurrentRates.GetAsOfAsync);
    // kuru olmayan birim sözlüğe girmez
    public static async Task<Dictionary<Currency, CurrentRateDto>> GetRatesAsync(IUnitOfWork unitOfWork, IEnumerable<Asset> assets, DateOnly today)
    {
        var currencies = assets
            .Where(a => a.Valuation == AssetValuation.Currency && a.Currency.HasValue && CurrentRates.IsForeign(a.Currency.Value))
            .Select(a => a.Currency!.Value)
            .Distinct()
            .ToList();

        var rates = new Dictionary<Currency, CurrentRateDto>();
        foreach (var currency in currencies)
            if (await CurrentRates.GetAsOfAsync(unitOfWork, currency, today) is { } rate)
                rates[currency] = rate;
        return rates;
    }

    // Varlıkları DTO'ya çevirip değerleri bugünün kurlarıyla doldurur
    public static async Task<List<AssetDto>> ToDtosAsync(IUnitOfWork unitOfWork, AutoMapper.IMapper mapper, IReadOnlyCollection<Asset> assets)
    {
        var rates = await GetRatesAsync(unitOfWork, assets, Today());
        var market = await EffectiveAssetPrice.LoadMarketAsync(unitOfWork,
            assets.Where(a => a.Valuation == AssetValuation.Price).Select(a => a.AssetPrice));
        var dtos = new List<AssetDto>(assets.Count);
        foreach (var asset in assets)
        {
            var dto = mapper.Map<AssetDto>(asset);
            Fill(dto, asset, rates, market);
            dtos.Add(dto);
        }
        return dtos;
    }

    // Etkin birim: Price → fiyatın birimi; Manual → kendi birimi; Currency → null
    public static AssetUnit? EffectiveUnit(Asset asset) => asset.Valuation switch
    {
        AssetValuation.Price => asset.AssetPrice?.Unit,
        AssetValuation.Manual => asset.Unit,
        _ => null
    };

    // UnitPrice, UnitPriceDate ve ValueInTry alanlarını doldurur (AssetPrice yüklenmiş olmalı).
    // Fiyat listesinde etkin fiyat kullanılır (otomatik kayıtta piyasa alış fiyatı)
    public static void Fill(AssetDto dto, Asset asset, IReadOnlyDictionary<Currency, CurrentRateDto> rates,
        IReadOnlyDictionary<string, MarketPrice> market)
    {
        dto.UnitPrice = null;
        dto.UnitPriceDate = null;
        dto.ValueInTry = null;

        switch (asset.Valuation)
        {
            case AssetValuation.Currency:
                if (asset.Currency == Currency.TRY)
                    dto.UnitPrice = 1m;
                else if (asset.Currency is { } currency && rates.TryGetValue(currency, out var rate))
                {
                    dto.UnitPrice = rate.Rate;
                    dto.UnitPriceDate = rate.Date;
                }
                break;

            case AssetValuation.Price:
                if (asset.AssetPrice != null)
                {
                    var effective = EffectiveAssetPrice.Resolve(asset.AssetPrice, market);
                    if (effective.Price is { } price)
                    {
                        dto.UnitPrice = price;
                        dto.UnitPriceDate = effective.PriceDate;
                    }
                }
                break;

            case AssetValuation.Manual:
                dto.ValueInTry = asset.ManualValue;
                return;
        }

        if (dto.UnitPrice is { } unitPrice)
            dto.ValueInTry = Math.Round(asset.Quantity * unitPrice, 2, MidpointRounding.AwayFromZero);
    }
}
