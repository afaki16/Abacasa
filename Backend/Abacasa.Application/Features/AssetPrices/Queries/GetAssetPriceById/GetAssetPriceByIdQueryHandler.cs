using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceById;

public class GetAssetPriceByIdQueryHandler : IRequestHandler<GetAssetPriceByIdQuery, Result<AssetPriceDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public GetAssetPriceByIdQueryHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<AssetPriceDto>> Handle(GetAssetPriceByIdQuery request, CancellationToken cancellationToken)
    {
        var price = await _unitOfWork.AssetPrices.GetByIdReadOnlyAsync(request.Id);

        if (price == null)
            return Result<AssetPriceDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["assetPrices.notFound"]));

        var dtos = await AssetPriceRules.ToDtosAsync(_unitOfWork, _mapper, new[] { price });
        return Result<AssetPriceDto>.Success(dtos[0]);
    }
}
