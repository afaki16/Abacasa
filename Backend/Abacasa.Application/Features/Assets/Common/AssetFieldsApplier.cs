using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;

namespace Abacasa.Application.Features.Assets.Common;

// Ekleme ve güncellemede istekteki alanları varlığa yazar. Referanslar repository ile yüklenir (tenant filtresi
// uygulanır; başka hanenin kaydı bulunamaz). Değerlemeye ait olmayan alanlar boşaltılır.
public static class AssetFieldsApplier
{
    public static async Task<Error?> ApplyAsync(Asset asset, IAssetFields request, IUnitOfWork unitOfWork, IJsonStringLocalizer localizer)
    {
        Person? owner = null;
        if (request.OwnerPersonId.HasValue)
        {
            owner = await unitOfWork.People.GetByIdAsync(request.OwnerPersonId.Value);
            if (owner == null)
                return Error.Failure(ErrorCode.ValidationFailed, localizer["assets.ownerNotFound"]);
        }

        AssetPrice? price = null;
        if (request.Valuation == AssetValuation.Price)
        {
            price = await unitOfWork.AssetPrices.GetByIdAsync(request.AssetPriceId!.Value);
            if (price == null)
                return Error.Failure(ErrorCode.ValidationFailed, localizer["assets.assetPriceNotFound"]);
        }

        asset.Name = request.Name.Trim();
        asset.Kind = request.Kind;
        asset.OwnerPersonId = owner?.Id;
        asset.OwnerPerson = owner;
        asset.Valuation = request.Valuation;
        asset.Quantity = request.Quantity;
        asset.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        asset.Currency = request.Valuation == AssetValuation.Currency ? request.Currency : null;
        asset.AssetPriceId = price?.Id;
        asset.AssetPrice = price;
        asset.Unit = request.Valuation == AssetValuation.Manual ? request.Unit : null;
        asset.ManualValue = request.Valuation == AssetValuation.Manual ? request.ManualValue : null;

        return null;
    }
}
