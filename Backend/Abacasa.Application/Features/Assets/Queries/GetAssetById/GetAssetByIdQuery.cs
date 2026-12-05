using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Assets.Queries.GetAssetById;

public class GetAssetByIdQuery : IRequest<Result<AssetDto>>
{
    public int Id { get; set; }
}
