using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.CreateProperty;

public class CreatePropertyCommand : IRequest<Result<PropertyDto>>
{
    public string Name { get; set; }
    public PropertyType Type { get; set; } = PropertyType.Residence;
    public int? OwnerPersonId { get; set; }
    public string? Address { get; set; }
    public string? Note { get; set; }
}
