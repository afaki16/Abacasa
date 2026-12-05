using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Assets.Commands.UpdateAsset;

public class UpdateAssetCommandHandler : IRequestHandler<UpdateAssetCommand, Result<AssetDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public UpdateAssetCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<AssetDto>> Handle(UpdateAssetCommand request, CancellationToken cancellationToken)
    {
        // Tracking'li yükle; başka hanenin kaydı filtre yüzünden bulunamaz
        var asset = await _unitOfWork.Assets.GetWithRelationsAsync(request.Id);

        if (asset == null)
            return Result<AssetDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["assets.notFound"]));

        var error = await AssetFieldsApplier.ApplyAsync(asset, request, _unitOfWork, _localizer);
        if (error != null)
            return Result<AssetDto>.Failure(error);

        _unitOfWork.Assets.Update(asset);
        await _unitOfWork.SaveChangesAsync();

        var dtos = await AssetValuationRules.ToDtosAsync(_unitOfWork, _mapper, new[] { asset });
        return Result<AssetDto>.Success(dtos[0]);
    }
}
