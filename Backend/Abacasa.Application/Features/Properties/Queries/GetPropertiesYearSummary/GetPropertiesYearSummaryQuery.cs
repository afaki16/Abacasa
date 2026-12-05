using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertiesYearSummary;

public class GetPropertiesYearSummaryQuery : IRequest<Result<PropertiesYearSummaryDto>>
{
    public int Year { get; set; }
}
