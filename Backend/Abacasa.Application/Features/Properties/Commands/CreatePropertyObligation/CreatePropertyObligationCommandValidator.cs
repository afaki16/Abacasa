using Abacasa.Domain.Common.Enums;
using FluentValidation;
using Abacasa.Application.Common.Localization;

namespace Abacasa.Application.Features.Properties.Commands.CreatePropertyObligation;

// Harcamaya bağlı kurallar handler'da (PropertyObligationRules): mülk bulunamazsa önce 404 dönmeli
public class CreatePropertyObligationCommandValidator : AbstractValidator<CreatePropertyObligationCommand>
{
    public CreatePropertyObligationCommandValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Type)
            .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.obligationType"]]);

        RuleFor(x => x.Date)
            .NotEmpty().WithMessage(localizer["validation.required", localizer["validation.fields.date"]]);

        // Diğer giderde geçerlilik sonu yok (handler işlem tarihini yazar)
        RuleFor(x => x.ValidUntil)
            .GreaterThan(x => x.Date).WithMessage(localizer["properties.validUntilAfterDate"])
            .When(x => x.Type != PropertyObligationType.Other);

        RuleFor(x => x.Amount)
            .GreaterThan(0).WithMessage(localizer["validation.greaterThan", localizer["validation.fields.amount"], 0])
            .When(x => x.Amount.HasValue);

        RuleFor(x => x.Note)
            .MaximumLength(200).WithMessage(localizer["validation.maxLength", localizer["validation.fields.note"], 200])
            .When(x => !string.IsNullOrEmpty(x.Note));
    }
}
