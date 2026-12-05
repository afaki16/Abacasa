using Abacasa.Application.Common.Results;
using MediatR;

namespace Abacasa.Application.Features.Assets.Commands.DeleteAsset;

public class DeleteAssetCommand : IRequest<Result<bool>>
{
    public int Id { get; set; }
}
