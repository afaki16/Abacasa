using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;

namespace Abacasa.Application.Features.Assets.Queries.GetAllAssets;

public class GetAllAssetsQuery : IRequest<PagedResult<AssetDto>>
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? SearchTerm { get; set; }
    // 0 → yalnızca hanenin ortak varlıkları
    public int? OwnerPersonId { get; set; }
    public AssetKind? Kind { get; set; }
}
