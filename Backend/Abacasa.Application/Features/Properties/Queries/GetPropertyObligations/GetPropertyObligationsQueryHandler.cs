using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyObligations;

public class GetPropertyObligationsQueryHandler : IRequestHandler<GetPropertyObligationsQuery, Result<List<PropertyObligationDto>>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public GetPropertyObligationsQueryHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<List<PropertyObligationDto>>> Handle(GetPropertyObligationsQuery request, CancellationToken cancellationToken)
    {
        // Önce mülk filtreli yüklenir; başka hanenin mülkü bulunamaz
        var property = await _unitOfWork.Properties.GetByIdAsync(request.PropertyId);

        if (property == null)
            return Result<List<PropertyObligationDto>>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        var obligations = await _unitOfWork.PropertyObligations.GetByPropertyReadOnlyAsync(property.Id);
        var dtos = _mapper.Map<List<PropertyObligationDto>>(obligations);

        // hasExpense: bağlı harcama Harcamalar'dan silinmiş olabilir; canlı olanlar tek sorguyla
        var liveExpenseIds = await _unitOfWork.PropertyObligations.GetLiveExpenseIdsAsync(
            obligations.Where(o => o.ExpenseId.HasValue).Select(o => o.ExpenseId!.Value));
        foreach (var dto in dtos)
            dto.HasExpense = dto.ExpenseId.HasValue && liveExpenseIds.Contains(dto.ExpenseId.Value);

        return Result<List<PropertyObligationDto>>.Success(dtos);
    }
}
