using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Commands.UpdateAssetPrice;

public class UpdateAssetPriceCommandHandler : IRequestHandler<UpdateAssetPriceCommand, Result<AssetPriceDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public UpdateAssetPriceCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<AssetPriceDto>> Handle(UpdateAssetPriceCommand request, CancellationToken cancellationToken)
    {
        // Tracking'li yükle; başka hanenin kaydı filtre yüzünden bulunamaz
        var price = await _unitOfWork.AssetPrices.GetByIdAsync(request.Id);

        if (price == null)
            return Result<AssetPriceDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["assetPrices.notFound"]));

        AssetPriceRules.Apply(price, request);

        _unitOfWork.AssetPrices.Update(price);
        await _unitOfWork.SaveChangesAsync();

        var dtos = await AssetPriceRules.ToDtosAsync(_unitOfWork, _mapper, new[] { price });
        return Result<AssetPriceDto>.Success(dtos[0]);
    }
}
