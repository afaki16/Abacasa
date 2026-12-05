using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.Assets.Common;

namespace Abacasa.Application.Features.Assets.Commands.CreateAsset;

public class CreateAssetCommandValidator : AssetFieldsValidator<CreateAssetCommand>
{
    public CreateAssetCommandValidator(IJsonStringLocalizer localizer) : base(localizer)
    {
    }
}
