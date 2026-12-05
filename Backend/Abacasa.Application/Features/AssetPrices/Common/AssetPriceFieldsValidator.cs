using FluentValidation;
using Abacasa.Application.Common.Localization;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Constants;

namespace Abacasa.Application.Features.AssetPrices.Common;

// Fiyat kaydı ekleme ve güncellemenin ortak alanları
public interface IAssetPriceFields
{
    string Name { get; }
    AssetUnit Unit { get; }
    string? MarketSource { get; }
    decimal? Price { get; }
    DateOnly? PriceDate { get; }
}

// Otomatik kayıtta kaynak izinli listede olmalı; birim, fiyat ve tarih yok sayılır.
// Elle kayıtta fiyat girilmişse sıfırdan büyük olmalı ve tarihi zorunludur.
public abstract class AssetPriceFieldsValidator<T> : AbstractValidator<T> where T : IAssetPriceFields
{
    protected AssetPriceFieldsValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Name)
            .Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage(localizer["validation.required", localizer["validation.fields.assetPriceName"]]);

        RuleFor(x => x.Name)
            .Must(n => n.Trim().Length <= 100).WithMessage(localizer["validation.maxLength", localizer["validation.fields.assetPriceName"], 100])
            .When(x => x.Name != null);

        RuleFor(x => x.MarketSource)
            .Must(MarketPriceSources.IsAllowed).WithMessage(localizer["assetPrices.marketSourceInvalid"])
            .When(x => IsMarket(x));

        When(x => !IsMarket(x), () =>
        {
            RuleFor(x => x.Unit)
                .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.unit"]]);

            RuleFor(x => x.Price)
                .GreaterThan(0).WithMessage(localizer["validation.greaterThan", localizer["validation.fields.price"], 0])
                .When(x => x.Price.HasValue);

            RuleFor(x => x.PriceDate)
                .NotNull().WithMessage(localizer["assetPrices.priceDateRequired"])
                .When(x => x.Price.HasValue);
        });
    }

    private static bool IsMarket(T x) => !string.IsNullOrWhiteSpace(x.MarketSource);
}
