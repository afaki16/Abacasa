using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Expenses.Dtos;

// Sesli harcama çözümleme sonucu (kayıt oluşturmaz). Tarih her zaman dolu: cümlede tarih yoksa bugün (İstanbul).
// Missing: eksik alanlar bu sırayla "amount", "category", "paymentMethod"; tamamsa boş.
public class VoiceExpenseParseDto
{
    public string Text { get; set; } = string.Empty;
    public DateOnly Date { get; set; }
    public bool DateSpoken { get; set; }
    public decimal? Amount { get; set; }
    public int? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public int? PaymentMethodId { get; set; }
    public string? PaymentMethodName { get; set; }
    public string? Description { get; set; }
    public List<string> Missing { get; set; } = new();
}
