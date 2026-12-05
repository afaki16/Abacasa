using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.AssetPrices.Common;

namespace Abacasa.Application.Features.AssetPrices.Commands.CreateAssetPrice;

public class CreateAssetPriceCommandValidator : AssetPriceFieldsValidator<CreateAssetPriceCommand>
{
    public CreateAssetPriceCommandValidator(IJsonStringLocalizer localizer) : base(localizer)
    {
    }
}
