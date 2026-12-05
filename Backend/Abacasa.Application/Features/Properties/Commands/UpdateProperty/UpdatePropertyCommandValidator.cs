using FluentValidation;
using Abacasa.Application.Common.Localization;

namespace Abacasa.Application.Features.Properties.Commands.UpdateProperty;

public class UpdatePropertyCommandValidator : AbstractValidator<UpdatePropertyCommand>
{
    public UpdatePropertyCommandValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.propertyId"]]);

        RuleFor(x => x.Name)
            .Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage(localizer["validation.required", localizer["validation.fields.propertyName"]])
            .MaximumLength(100).WithMessage(localizer["validation.maxLength", localizer["validation.fields.propertyName"], 100]);

        RuleFor(x => x.Type)
            .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.propertyType"]]);

        RuleFor(x => x.OwnerPersonId)
            .GreaterThan(0).WithMessage(localizer["validation.required", localizer["validation.fields.personId"]])
            .When(x => x.OwnerPersonId.HasValue);

        RuleFor(x => x.Address)
            .MaximumLength(200).WithMessage(localizer["validation.maxLength", localizer["validation.fields.address"], 200])
            .When(x => !string.IsNullOrEmpty(x.Address));

        RuleFor(x => x.Note)
            .MaximumLength(200).WithMessage(localizer["validation.maxLength", localizer["validation.fields.note"], 200])
            .When(x => !string.IsNullOrEmpty(x.Note));
    }
}
