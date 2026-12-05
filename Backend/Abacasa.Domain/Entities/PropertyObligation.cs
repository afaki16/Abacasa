using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using System;

namespace Abacasa.Domain.Entities;

// Mülk işlemi: DASK, konut sigortası, kira sözleşmesi ya da diğer gider. Güncel kayıt, mülk ve tür için en büyük ValidUntil'e sahip kayıttır.
public class PropertyObligation : BaseAuditableEntity, ITenantScoped
{
    public int TenantId { get; set; }

    public int PropertyId { get; set; }
    public Property Property { get; set; }

    public PropertyObligationType Type { get; set; }
    public DateOnly Date { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? Amount { get; set; }
    public string? Note { get; set; }

    // "Harcama olarak da kaydet" ile oluşan harcama; işlemin tarih/tutar değişikliği ve silinmesi harcamaya yansır, tersi yansımaz
    public int? ExpenseId { get; set; }
    public Expense? Expense { get; set; }
}
