using Abacasa.Application.Common.Results;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Commands.DeleteAssetPrice;

public class DeleteAssetPriceCommand : IRequest<Result<bool>>
{
    public int Id { get; set; }
}
