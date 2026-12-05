using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Dtos;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceSources;

public class GetAssetPriceSourcesQuery : IRequest<Result<List<AssetPriceSourceDto>>>
{
}
