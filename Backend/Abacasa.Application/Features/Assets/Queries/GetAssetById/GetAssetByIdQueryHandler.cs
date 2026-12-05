using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Assets.Queries.GetAssetById;

public class GetAssetByIdQueryHandler : IRequestHandler<GetAssetByIdQuery, Result<AssetDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public GetAssetByIdQueryHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<AssetDto>> Handle(GetAssetByIdQuery request, CancellationToken cancellationToken)
    {
        var asset = await _unitOfWork.Assets.GetWithRelationsReadOnlyAsync(request.Id);

        if (asset == null)
            return Result<AssetDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["assets.notFound"]));

        var dtos = await AssetValuationRules.ToDtosAsync(_unitOfWork, _mapper, new[] { asset });
        return Result<AssetDto>.Success(dtos[0]);
    }
}
