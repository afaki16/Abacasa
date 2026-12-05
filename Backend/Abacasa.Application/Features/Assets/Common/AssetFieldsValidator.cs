using FluentValidation;
using Abacasa.Application.Common.Localization;
using Abacasa.Domain.Common.Enums;

namespace Abacasa.Application.Features.Assets.Common;

// Varlık ekleme ve güncellemenin ortak alanları
public interface IAssetFields
{
    string Name { get; }
    AssetKind Kind { get; }
    int? OwnerPersonId { get; }
    AssetValuation Valuation { get; }
    Currency? Currency { get; }
    int? AssetPriceId { get; }
    decimal Quantity { get; }
    AssetUnit? Unit { get; }
    decimal? ManualValue { get; }
    string? Note { get; }
}

// Değerlemeye göre alan kuralları. Değerlemeye ait olmayan alanlar reddedilmez; handler kaydederken boşaltır.
public abstract class AssetFieldsValidator<T> : AbstractValidator<T> where T : IAssetFields
{
    protected AssetFieldsValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Name)
            .Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage(localizer["validation.required", localizer["validation.fields.assetName"]]);

        RuleFor(x => x.Name)
            .Must(n => n.Trim().Length <= 100).WithMessage(localizer["validation.maxLength", localizer["validation.fields.assetName"], 100])
            .When(x => x.Name != null);

        RuleFor(x => x.Kind)
            .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.assetKind"]]);

        RuleFor(x => x.Valuation)
            .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.valuation"]]);

        RuleFor(x => x.OwnerPersonId)
            .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.personId"]])
            .When(x => x.OwnerPersonId.HasValue);

        RuleFor(x => x.Quantity)
            .GreaterThan(0).WithMessage(localizer["validation.greaterThan", localizer["validation.fields.quantity"], 0]);

        // Kur: para birimi zorunlu; çeyrek altın adettir
        When(x => x.Valuation == AssetValuation.Currency, () =>
        {
            RuleFor(x => x.Currency)
                .NotNull().WithMessage(localizer["validation.required", localizer["validation.fields.currency"]])
                .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.currency"]]);

            RuleFor(x => x.Quantity)
                .Must(q => q == decimal.Truncate(q)).WithMessage(localizer["assets.quarterGoldWhole"])
                .When(x => x.Currency == Currency.QuarterGold);
        });

        // Fiyat listesi: fiyat kaydı zorunlu
        When(x => x.Valuation == AssetValuation.Price, () =>
        {
            RuleFor(x => x.AssetPriceId)
                .NotNull().WithMessage(localizer["validation.required", localizer["validation.fields.assetPriceId"]])
                .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.assetPriceId"]]);
        });

        // Elle değer: birim zorunlu, değer isteğe bağlı ve negatif olamaz
        When(x => x.Valuation == AssetValuation.Manual, () =>
        {
            RuleFor(x => x.Unit)
                .NotNull().WithMessage(localizer["validation.required", localizer["validation.fields.unit"]])
                .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.unit"]]);

            RuleFor(x => x.ManualValue)
                .GreaterThanOrEqualTo(0).WithMessage(localizer["validation.minValue", localizer["validation.fields.manualValue"], 0])
                .When(x => x.ManualValue.HasValue);
        });

        RuleFor(x => x.Note)
            .MaximumLength(200).WithMessage(localizer["validation.maxLength", localizer["validation.fields.note"], 200])
            .When(x => !string.IsNullOrEmpty(x.Note));
    }
}
