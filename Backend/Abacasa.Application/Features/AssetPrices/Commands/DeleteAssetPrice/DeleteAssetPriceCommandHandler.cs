using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Commands.DeleteAssetPrice;

public class DeleteAssetPriceCommandHandler : IRequestHandler<DeleteAssetPriceCommand, Result<bool>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJsonStringLocalizer _localizer;

    public DeleteAssetPriceCommandHandler(IUnitOfWork unitOfWork, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _localizer = localizer;
    }

    public async Task<Result<bool>> Handle(DeleteAssetPriceCommand request, CancellationToken cancellationToken)
    {
        var price = await _unitOfWork.AssetPrices.GetByIdAsync(request.Id);

        if (price == null)
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["assetPrices.notFound"]));

        // Bağlı canlı varlığı olan fiyat kaydı silinemez
        if (await _unitOfWork.AssetPrices.IsInUseAsync(price.Id))
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.InvalidOperation,
                _localizer["assetPrices.inUse"],
                409));

        _unitOfWork.AssetPrices.SoftDelete(price);
        await _unitOfWork.SaveChangesAsync();

        return Result<bool>.Success(true);
    }
}
