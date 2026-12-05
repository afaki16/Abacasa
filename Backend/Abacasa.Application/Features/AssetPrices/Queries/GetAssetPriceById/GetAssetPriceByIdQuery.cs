using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Dtos;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceById;

public class GetAssetPriceByIdQuery : IRequest<Result<AssetPriceDto>>
{
    public int Id { get; set; }
}
