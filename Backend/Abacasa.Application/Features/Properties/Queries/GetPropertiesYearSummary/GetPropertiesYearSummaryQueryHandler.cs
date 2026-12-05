using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Ledger.Common;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Linq;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertiesYearSummary;

// Bütün mülklerin yıllık özeti: aktif mülkler ve o yıl verisi olan pasif mülkler, genel toplamlarla
public class GetPropertiesYearSummaryQueryHandler : IRequestHandler<GetPropertiesYearSummaryQuery, Result<PropertiesYearSummaryDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetPropertiesYearSummaryQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Result<PropertiesYearSummaryDto>> Handle(GetPropertiesYearSummaryQuery request, CancellationToken cancellationToken)
    {
        var properties = await _unitOfWork.Properties.GetAllWithOwnerReadOnlyAsync();
        var summaries = await PropertySummaryBuilder.BuildAsync(_unitOfWork, request.Year, properties, null, onlyWithData: true);

        // Her mülkün güncel kira sözleşmesi
        var obligations = await _unitOfWork.PropertyObligations.GetByPropertiesReadOnlyAsync(summaries.Select(s => s.PropertyId).ToList());
        var leases = PropertyObligationRules.PickCurrent(obligations)
            .Where(o => o.Type == PropertyObligationType.LeaseContract)
            .ToDictionary(o => o.PropertyId);
        foreach (var summary in summaries)
        {
            if (leases.TryGetValue(summary.PropertyId, out var lease))
                summary.Lease = new PropertyLeaseDto { Date = lease.Date, ValidUntil = lease.ValidUntil, Amount = lease.Amount };
        }

        var incomeTotal = LedgerRules.Round(summaries.Sum(s => s.IncomeTotal));
        var expenseTotal = LedgerRules.Round(summaries.Sum(s => s.ExpenseTotal));

        return Result<PropertiesYearSummaryDto>.Success(new PropertiesYearSummaryDto
        {
            Year = request.Year,
            Properties = summaries,
            IncomeByMonth = Enumerable.Range(0, 12).Select(m => LedgerRules.Round(summaries.Sum(s => s.IncomeByMonth[m]))).ToArray(),
            ExpenseByMonth = Enumerable.Range(0, 12).Select(m => LedgerRules.Round(summaries.Sum(s => s.ExpenseByMonth[m]))).ToArray(),
            IncomeTotal = incomeTotal,
            ExpenseTotal = expenseTotal,
            NetTotal = incomeTotal - expenseTotal
        });
    }
}
