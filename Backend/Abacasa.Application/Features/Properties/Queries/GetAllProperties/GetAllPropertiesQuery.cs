using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Properties.Queries.GetAllProperties;

public class GetAllPropertiesQuery : IRequest<PagedResult<PropertyDto>>
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string SearchTerm { get; set; }
    public bool? IsActive { get; set; }
}
