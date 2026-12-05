using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;

namespace Abacasa.Domain.Entities;

// Mülk (konut, işyeri, arsa...). Harcama, yıllık tablo kalemi ve sabit ödeme isteğe bağlı olarak bir mülke bağlanabilir.
public class Property : BaseAuditableEntity, ITenantScoped
{
    public int TenantId { get; set; }
    public string Name { get; set; }

    public PropertyType Type { get; set; }

    // Boşsa mülk hanenindir
    public int? OwnerPersonId { get; set; }
    public Person? OwnerPerson { get; set; }

    public string? Address { get; set; }
    public string? Note { get; set; }
    public bool IsActive { get; set; }

    public Property()
    {
        IsActive = true;
        Type = PropertyType.Residence;
    }
}
