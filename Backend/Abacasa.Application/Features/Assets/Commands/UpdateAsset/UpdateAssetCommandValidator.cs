using FluentValidation;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.Assets.Common;

namespace Abacasa.Application.Features.Assets.Commands.UpdateAsset;

public class UpdateAssetCommandValidator : AssetFieldsValidator<UpdateAssetCommand>
{
    public UpdateAssetCommandValidator(IJsonStringLocalizer localizer) : base(localizer)
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.assetId"]]);
    }
}
