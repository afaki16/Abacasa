using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyObligations;

public class GetPropertyObligationsQuery : IRequest<Result<List<PropertyObligationDto>>>
{
    public int PropertyId { get; set; }
}
