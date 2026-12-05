using AutoMapper;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;
using System.Linq;

namespace Abacasa.Application.Features.Assets.Queries.GetAllAssets;

public class GetAllAssetsQueryHandler : IRequestHandler<GetAllAssetsQuery, PagedResult<AssetDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetAllAssetsQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<PagedResult<AssetDto>> Handle(GetAllAssetsQuery request, CancellationToken cancellationToken)
    {
        var filter = new AssetFilter
        {
            OwnerPersonId = request.OwnerPersonId,
            Kind = request.Kind,
            SearchTerm = request.SearchTerm
        };

        var (assets, totalCount) = await _unitOfWork.Assets.GetAssetsPagedAsync(request.Page, request.PageSize, filter);

        // TL karşılıkları bugünün kurları ve fiyat listesiyle hesaplanır (saklanmaz)
        var dtos = await AssetValuationRules.ToDtosAsync(_unitOfWork, _mapper, assets.ToList());

        var totalPages = (int)System.Math.Ceiling(totalCount / (double)request.PageSize);

        return PagedResult<AssetDto>.Success(dtos, request.Page, totalPages, totalCount);
    }
}
