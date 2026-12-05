using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using MediatR;

namespace Abacasa.Application.Features.Assets.Commands.CreateAsset;

public class CreateAssetCommandHandler : IRequestHandler<CreateAssetCommand, Result<AssetDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public CreateAssetCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<AssetDto>> Handle(CreateAssetCommand request, CancellationToken cancellationToken)
    {
        // TenantId ApplicationDbContext tarafından atanır
        var asset = new Asset();
        var error = await AssetFieldsApplier.ApplyAsync(asset, request, _unitOfWork, _localizer);
        if (error != null)
            return Result<AssetDto>.Failure(error);

        await _unitOfWork.Assets.AddAsync(asset);
        await _unitOfWork.SaveChangesAsync();

        var dtos = await AssetValuationRules.ToDtosAsync(_unitOfWork, _mapper, new[] { asset });
        return Result<AssetDto>.Success(dtos[0]);
    }
}
