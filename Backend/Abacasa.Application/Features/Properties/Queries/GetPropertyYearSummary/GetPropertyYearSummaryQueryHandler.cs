using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyYearSummary;

// Tek mülkün yıllık özeti (pasif mülk de verisi olmasa döner)
public class GetPropertyYearSummaryQueryHandler : IRequestHandler<GetPropertyYearSummaryQuery, Result<PropertyYearSummaryDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJsonStringLocalizer _localizer;

    public GetPropertyYearSummaryQueryHandler(IUnitOfWork unitOfWork, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _localizer = localizer;
    }

    public async Task<Result<PropertyYearSummaryDto>> Handle(GetPropertyYearSummaryQuery request, CancellationToken cancellationToken)
    {
        // Filtreli yükleme; başka hanenin mülkü bulunamaz
        var property = await _unitOfWork.Properties.GetWithOwnerReadOnlyAsync(request.PropertyId);

        if (property == null)
            return Result<PropertyYearSummaryDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        var summaries = await PropertySummaryBuilder.BuildAsync(_unitOfWork, request.Year, new[] { property }, property.Id, onlyWithData: false);

        return Result<PropertyYearSummaryDto>.Success(summaries[0]);
    }
}
