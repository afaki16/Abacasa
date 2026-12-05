using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Constants;
using MediatR;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceSources;

// Otomatik fiyat kaynakları izinli liste sırasıyla; ad istek diline göre (en → İngilizce, diğerleri Türkçe)
public class GetAssetPriceSourcesQueryHandler : IRequestHandler<GetAssetPriceSourcesQuery, Result<List<AssetPriceSourceDto>>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetAssetPriceSourcesQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Result<List<AssetPriceSourceDto>>> Handle(GetAssetPriceSourcesQuery request, CancellationToken cancellationToken)
    {
        var market = (await _unitOfWork.MarketPrices.GetByKeysReadOnlyAsync(MarketPriceSources.All.Select(s => s.Key)))
            .GroupBy(p => p.Key)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);

        var english = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";

        var sources = MarketPriceSources.All.Select(s =>
        {
            market.TryGetValue(s.Key, out var m);
            return new AssetPriceSourceDto
            {
                Key = s.Key,
                Name = english ? s.NameEn : s.NameTr,
                Unit = s.Unit,
                Buying = m?.Buying,
                Selling = m?.Selling,
                UpdatedAt = m == null ? null : DateTime.SpecifyKind(m.SourceUpdatedAt, DateTimeKind.Utc)
            };
        }).ToList();

        return Result<List<AssetPriceSourceDto>>.Success(sources);
    }
}
