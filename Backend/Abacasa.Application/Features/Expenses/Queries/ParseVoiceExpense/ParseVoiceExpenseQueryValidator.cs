using FluentValidation;
using Abacasa.Application.Common.Localization;

namespace Abacasa.Application.Features.Expenses.Queries.ParseVoiceExpense;

public class ParseVoiceExpenseQueryValidator : AbstractValidator<ParseVoiceExpenseQuery>
{
    public const int MaxTextLength = 300;

    public ParseVoiceExpenseQueryValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Text)
            .NotEmpty().WithMessage(localizer["validation.required", localizer["validation.fields.voiceText"]])
            .MaximumLength(MaxTextLength).WithMessage(localizer["validation.maxLength", localizer["validation.fields.voiceText"], MaxTextLength]);
    }
}
