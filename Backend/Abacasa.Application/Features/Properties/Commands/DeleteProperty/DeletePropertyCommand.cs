using Abacasa.Application.Common.Results;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.DeleteProperty;

public class DeletePropertyCommand : IRequest<Result<bool>>
{
    public int Id { get; set; }
}
