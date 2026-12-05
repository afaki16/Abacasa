using FluentValidation;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.AssetPrices.Common;

namespace Abacasa.Application.Features.AssetPrices.Commands.UpdateAssetPrice;

public class UpdateAssetPriceCommandValidator : AssetPriceFieldsValidator<UpdateAssetPriceCommand>
{
    public UpdateAssetPriceCommandValidator(IJsonStringLocalizer localizer) : base(localizer)
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.assetPriceId"]]);
    }
}
