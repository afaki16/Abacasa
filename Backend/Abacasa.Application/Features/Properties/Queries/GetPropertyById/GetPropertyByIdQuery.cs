using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyById;

public class GetPropertyByIdQuery : IRequest<Result<PropertyDto>>
{
    public int Id { get; set; }
}
