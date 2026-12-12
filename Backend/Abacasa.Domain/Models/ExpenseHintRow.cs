using System;

namespace Abacasa.Domain.Models;

// Hızlı giriş önerileri için hafif harcama satırı
public class ExpenseHintRow
{
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }
    public string? Description { get; set; }
    public int CategoryId { get; set; }
    public int PaymentMethodId { get; set; }
    public int? OwnerPersonId { get; set; }
    public int? PropertyId { get; set; }
}
