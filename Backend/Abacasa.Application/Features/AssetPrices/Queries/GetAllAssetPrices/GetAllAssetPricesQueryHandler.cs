using AutoMapper;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAllAssetPrices;

public class GetAllAssetPricesQueryHandler : IRequestHandler<GetAllAssetPricesQuery, PagedResult<AssetPriceDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetAllAssetPricesQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<PagedResult<AssetPriceDto>> Handle(GetAllAssetPricesQuery request, CancellationToken cancellationToken)
    {
        var (prices, totalCount) = await _unitOfWork.AssetPrices.GetAssetPricesPagedAsync(request.Page, request.PageSize, request.SearchTerm);
        // Etkin fiyatlar ve bağlı varlık sayıları sayfadaki kayıtlar için toplu sorgularla
        var dtos = await AssetPriceRules.ToDtosAsync(_unitOfWork, _mapper, prices.ToList());

        var totalPages = (int)System.Math.Ceiling(totalCount / (double)request.PageSize);

        return PagedResult<AssetPriceDto>.Success(dtos, request.Page, totalPages, totalCount);
    }
}
