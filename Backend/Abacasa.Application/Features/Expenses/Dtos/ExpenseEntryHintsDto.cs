using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Expenses.Dtos;

// Hızlı giriş önerileri (son 1 yılın plan dışı harcamalarından). İstemci yazdıkça yerelde süzer:
// açıklama eşleşirse o açıklamanın son kaydındaki alanlar, yalnızca kategori seçilirse kategorinin son kaydındaki
// ödeme aracı/kişi/mülk doldurulur.
public class ExpenseEntryHintsDto
{
    public List<ExpenseDescriptionHintDto> Descriptions { get; set; } = new();
    public List<ExpenseCategoryHintDto> Categories { get; set; } = new();
}

public class ExpenseDescriptionHintDto
{
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PaymentMethodId { get; set; }
    public int? OwnerPersonId { get; set; }
    public int? PropertyId { get; set; }
    public decimal LastAmount { get; set; }
    public DateOnly LastDate { get; set; }
    public int Count { get; set; }
}

public class ExpenseCategoryHintDto
{
    public int CategoryId { get; set; }
    public int PaymentMethodId { get; set; }
    public int? OwnerPersonId { get; set; }
    public int? PropertyId { get; set; }
}
