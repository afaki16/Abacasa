using AutoMapper;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.Properties.Queries.GetAllProperties;

public class GetAllPropertiesQueryHandler : IRequestHandler<GetAllPropertiesQuery, PagedResult<PropertyDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetAllPropertiesQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<PagedResult<PropertyDto>> Handle(GetAllPropertiesQuery request, CancellationToken cancellationToken)
    {
        var filter = new PropertyFilter
        {
            IsActive = request.IsActive,
            SearchTerm = request.SearchTerm
        };

        var (properties, totalCount) = await _unitOfWork.Properties.GetPropertiesPagedAsync(request.Page, request.PageSize, filter);
        var dtos = _mapper.Map<List<PropertyDto>>(properties);

        // Güncel kayıtlar sayfadaki mülkler için tek sorguyla
        var obligations = await _unitOfWork.PropertyObligations.GetByPropertiesReadOnlyAsync(dtos.Select(d => d.Id));
        var byProperty = obligations.ToLookup(o => o.PropertyId);
        foreach (var dto in dtos)
            dto.Current = PropertyObligationRules.CurrentDtos(byProperty[dto.Id]);

        var totalPages = (int)System.Math.Ceiling(totalCount / (double)request.PageSize);

        return PagedResult<PropertyDto>.Success(dtos, request.Page, totalPages, totalCount);
    }
}
