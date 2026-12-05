using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Dtos;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAllAssetPrices;

public class GetAllAssetPricesQuery : IRequest<PagedResult<AssetPriceDto>>
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? SearchTerm { get; set; }
}
