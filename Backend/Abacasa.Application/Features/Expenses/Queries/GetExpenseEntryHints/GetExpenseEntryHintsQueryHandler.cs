using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Expenses.Dtos;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Linq;

namespace Abacasa.Application.Features.Expenses.Queries.GetExpenseEntryHints;

// Hızlı giriş önerileri. Tenant filtresi otomatik; sabit ödemeye bağlı kayıtlar ve pasif ödeme araçları dahil edilmez.
public class GetExpenseEntryHintsQueryHandler : IRequestHandler<GetExpenseEntryHintsQuery, Result<ExpenseEntryHintsDto>>
{
    private const int MaxDescriptions = 300;

    private readonly IUnitOfWork _unitOfWork;

    public GetExpenseEntryHintsQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Result<ExpenseEntryHintsDto>> Handle(GetExpenseEntryHintsQuery request, CancellationToken cancellationToken)
    {
        var since = AssetValuationRules.Today().AddYears(-1);
        var rows = await _unitOfWork.Expenses.GetEntryHintRowsAsync(since);

        var activeMethodIds = (await _unitOfWork.PaymentMethods.FindAsync(p => p.IsActive))
            .Select(p => p.Id)
            .ToHashSet();
        // Satırlar yeniden eskiye sıralı
        var usable = rows.Where(r => activeMethodIds.Contains(r.PaymentMethodId)).ToList();

        var descriptions = usable
            .Where(r => !string.IsNullOrWhiteSpace(r.Description))
            .GroupBy(r => r.Description!.Trim().ToLowerInvariant())
            .Select(g =>
            {
                var last = g.First();
                return new ExpenseDescriptionHintDto
                {
                    Description = last.Description!.Trim(),
                    CategoryId = last.CategoryId,
                    PaymentMethodId = last.PaymentMethodId,
                    OwnerPersonId = last.OwnerPersonId,
                    PropertyId = last.PropertyId,
                    LastAmount = last.Amount,
                    LastDate = last.Date,
                    Count = g.Count()
                };
            })
            .OrderByDescending(h => h.Count)
            .ThenByDescending(h => h.LastDate)
            .Take(MaxDescriptions)
            .ToList();

        var categories = usable
            .GroupBy(r => r.CategoryId)
            .Select(g =>
            {
                var last = g.First();
                return new ExpenseCategoryHintDto
                {
                    CategoryId = last.CategoryId,
                    PaymentMethodId = last.PaymentMethodId,
                    OwnerPersonId = last.OwnerPersonId,
                    PropertyId = last.PropertyId
                };
            })
            .ToList();

        return Result<ExpenseEntryHintsDto>.Success(new ExpenseEntryHintsDto
        {
            Descriptions = descriptions,
            Categories = categories
        });
    }
}
