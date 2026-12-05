using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.UpdateProperty;

public class UpdatePropertyCommand : IRequest<Result<PropertyDto>>
{
    public int Id { get; set; }
    public string Name { get; set; }
    public PropertyType Type { get; set; } = PropertyType.Residence;
    public int? OwnerPersonId { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; }
    public string? Note { get; set; }
}
