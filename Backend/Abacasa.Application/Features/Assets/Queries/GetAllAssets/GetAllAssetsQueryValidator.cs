using FluentValidation;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Pagination;

namespace Abacasa.Application.Features.Assets.Queries.GetAllAssets;

public class GetAllAssetsQueryValidator : AbstractValidator<GetAllAssetsQuery>
{
    public GetAllAssetsQueryValidator(IJsonStringLocalizer localizer)
    {
        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(PaginationLimits.MinPage)
            .WithMessage(localizer["validation.minValue", localizer["validation.fields.page"], PaginationLimits.MinPage]);

        RuleFor(x => x.PageSize)
            .InclusiveBetween(PaginationLimits.MinPageSize, PaginationLimits.MaxAssetsPageSize)
            .WithMessage(localizer["validation.range", localizer["validation.fields.pageSize"], PaginationLimits.MinPageSize, PaginationLimits.MaxAssetsPageSize]);

        RuleFor(x => x.OwnerPersonId)
            .GreaterThanOrEqualTo(0).WithMessage(localizer["validation.minValue", localizer["validation.fields.personId"], 0])
            .When(x => x.OwnerPersonId.HasValue);

        RuleFor(x => x.Kind)
            .IsInEnum().WithMessage(localizer["validation.invalidEnum", localizer["validation.fields.assetKind"]])
            .When(x => x.Kind.HasValue);
    }
}
