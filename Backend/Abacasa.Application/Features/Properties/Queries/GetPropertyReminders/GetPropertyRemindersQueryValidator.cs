using FluentValidation;
using Abacasa.Application.Common.Localization;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyReminders;

public class GetPropertyRemindersQueryValidator : AbstractValidator<GetPropertyRemindersQuery>
{
    public GetPropertyRemindersQueryValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Today)
            .NotNull().WithMessage(localizer["validation.required", localizer["validation.fields.today"]]);
    }
}
