using Abacasa.Application.Common.Results;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.DeletePropertyObligation;

public class DeletePropertyObligationCommand : IRequest<Result<bool>>
{
    public int PropertyId { get; set; }
    public int ObligationId { get; set; }
}
