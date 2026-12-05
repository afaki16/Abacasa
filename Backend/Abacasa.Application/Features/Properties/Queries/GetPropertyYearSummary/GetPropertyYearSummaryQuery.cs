using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyYearSummary;

public class GetPropertyYearSummaryQuery : IRequest<Result<PropertyYearSummaryDto>>
{
    public int PropertyId { get; set; }
    public int Year { get; set; }
}
