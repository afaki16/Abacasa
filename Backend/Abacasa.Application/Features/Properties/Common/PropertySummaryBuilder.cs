using Abacasa.Application.Features.Ledger.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Application.Features.Properties.Common;

// Mülk yıllık özeti. Gelir: mülke bağlı elle gelir kalemleri (yıllık tablo hücreleri).
// Gider: mülke bağlı harcamalar kayıt tarihine göre kategori satırlarında (yemek kartı hariç, yıllık tablo kuralı)
// + mülke bağlı elle gider kalemleri. İşlemler yalnızca bağlı harcamalarıyla girer.
// Sorgular veritabanında gruplu ve sabit sayıda (N+1 yok).
public static class PropertySummaryBuilder
{
    // Adlar Türkçe sıralanır (Ç, Ö, Ş, Ü ...)
    private static readonly StringComparer NameComparer = StringComparer.Create(new CultureInfo("tr-TR"), ignoreCase: true);

    /// properties verilen mülkler; propertyId verilirse sorgular yalnızca o mülk için yapılır.
    /// onlyWithData: pasif mülkler yalnızca o yıl verisi varsa döner (liste); tek mülk sorgusunda false.
    public static async Task<List<PropertyYearSummaryDto>> BuildAsync(IUnitOfWork unitOfWork, int year,
        IReadOnlyCollection<Property> properties, int? propertyId, bool onlyWithData)
    {
        var categoryTotals = await unitOfWork.Properties.GetExpenseCategoryMonthTotalsAsync(year, propertyId);
        var items = await unitOfWork.Properties.GetLedgerItemsReadOnlyAsync(propertyId);
        var amounts = await unitOfWork.Properties.GetLedgerMonthAmountsAsync(year, propertyId);

        var categoryByProperty = categoryTotals.ToLookup(t => t.PropertyId);
        var itemsByProperty = items.ToLookup(i => i.PropertyId!.Value);
        var amountsByItem = amounts
            .GroupBy(a => a.LedgerItemId)
            .ToDictionary(g => g.Key, g => g.Select(a => (a.Month, a.Amount)).ToList());

        var result = new List<PropertyYearSummaryDto>();
        foreach (var property in properties.OrderBy(p => p.Name, NameComparer))
        {
            var propertyItems = itemsByProperty[property.Id].ToList();

            var incomeLines = ManualLines(propertyItems, LedgerDirection.Income, amountsByItem);
            var expenseLines = categoryByProperty[property.Id]
                .GroupBy(t => new { t.CategoryId, t.CategoryName })
                .OrderBy(g => g.Key.CategoryName, NameComparer)
                .Select(g => BuildLine($"{PropertySummaryLineSource.Category}-{g.Key.CategoryId}", PropertySummaryLineSource.Category,
                    g.Key.CategoryId, g.Key.CategoryName, g.Select(t => (t.Month, t.Total))))
                .Concat(ManualLines(propertyItems, LedgerDirection.Expense, amountsByItem))
                .ToList();

            var hasData = incomeLines.Concat(expenseLines).Any(l => l.Months.Any(m => m.HasValue));
            if (onlyWithData && !property.IsActive && !hasData)
                continue;

            var incomeByMonth = ByMonth(incomeLines);
            var expenseByMonth = ByMonth(expenseLines);
            var incomeTotal = LedgerRules.Round(incomeLines.Sum(l => l.Total));
            var expenseTotal = LedgerRules.Round(expenseLines.Sum(l => l.Total));

            result.Add(new PropertyYearSummaryDto
            {
                PropertyId = property.Id,
                Name = property.Name,
                Type = property.Type,
                OwnerName = property.OwnerPerson?.Name,
                IsActive = property.IsActive,
                Year = year,
                IncomeByMonth = incomeByMonth,
                ExpenseByMonth = expenseByMonth,
                IncomeTotal = incomeTotal,
                ExpenseTotal = expenseTotal,
                NetTotal = incomeTotal - expenseTotal,
                IncomeLines = incomeLines,
                ExpenseLines = expenseLines
            });
        }

        return result;
    }

    public static decimal[] ByMonth(IEnumerable<PropertySummaryLineDto> lines)
    {
        var list = lines.ToList();
        return Enumerable.Range(0, 12).Select(m => LedgerRules.Round(list.Sum(l => l.Months[m] ?? 0m))).ToArray();
    }

    // Aktif kalemler verisi olmasa da, pasif kalemler yalnızca o yıl verisi varsa listelenir (yıllık tablo kuralı)
    private static List<PropertySummaryLineDto> ManualLines(List<LedgerItem> items, LedgerDirection direction,
        Dictionary<int, List<(int Month, decimal Amount)>> amountsByItem)
    {
        return items
            .Where(i => i.Direction == direction && (i.IsActive || amountsByItem.ContainsKey(i.Id)))
            .OrderBy(i => i.Name, NameComparer)
            .Select(i => BuildLine($"{PropertySummaryLineSource.Manual}-{i.Id}", PropertySummaryLineSource.Manual, i.Id, i.Name,
                amountsByItem.TryGetValue(i.Id, out var cells) ? cells : Enumerable.Empty<(int, decimal)>()))
            .ToList();
    }

    private static PropertySummaryLineDto BuildLine(string key, string source, int id, string name,
        IEnumerable<(int Month, decimal Amount)> cells)
    {
        var months = new decimal?[12];
        foreach (var (month, amount) in cells)
            months[month - 1] = (months[month - 1] ?? 0m) + amount;

        return new PropertySummaryLineDto
        {
            Key = key,
            Source = source,
            Id = id,
            Name = name,
            Months = months.Select(m => m.HasValue ? LedgerRules.Round(m.Value) : (decimal?)null).ToArray(),
            Total = LedgerRules.Round(months.Sum(m => m ?? 0m))
        };
    }
}
