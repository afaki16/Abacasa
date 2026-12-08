using Abacasa.Domain.Entities;
using Abacasa.Domain.Common.Enums;
using System.Collections.Generic;

namespace Abacasa.Domain.Entities;

    public class Tenant : BaseAuditableEntity
{
    public string Name { get; set; }
    public string Description { get; set; }
    public string? Domain { get; set; } // kullanıcının açtığı hanelerde null
    public bool IsActive { get; set; }

    // İsteğe bağlı modüller (HouseholdModule). Yeni hanede hepsi kapalı; hane yöneticisi hane ayarlarından açar.
    // Kapatmak veriyi silmez.
    public bool DebtsEnabled { get; set; }
    public bool DonationsEnabled { get; set; }
    // Bağış hedefleri ve emanetler (zekat/emanet); yalnızca Bağışlar açıkken geçerli
    public bool DonationExtrasEnabled { get; set; }
    public bool BudgetsEnabled { get; set; }
    public bool LedgerEnabled { get; set; }
    public bool VehiclesEnabled { get; set; }
    public bool PropertiesEnabled { get; set; }
    public bool AssetsEnabled { get; set; }
    public string ContactEmail { get; set; }
    public string ContactPhone { get; set; }

    // Navigation properties
    public ICollection<User> Users { get; set; }

    public Tenant()
    {
        Users = new HashSet<User>();
        IsActive = true;
        DonationExtrasEnabled = false;
    }

    // Modülün etkin durumu (alt modül üstüyle birlikte)
    public bool IsModuleEnabled(HouseholdModule module) => module switch
    {
        HouseholdModule.Debts => DebtsEnabled,
        HouseholdModule.Donations => DonationsEnabled,
        HouseholdModule.DonationExtras => DonationsEnabled && DonationExtrasEnabled,
        HouseholdModule.Budgets => BudgetsEnabled,
        HouseholdModule.Ledger => LedgerEnabled,
        HouseholdModule.Vehicles => VehiclesEnabled,
        HouseholdModule.Properties => PropertiesEnabled,
        HouseholdModule.Assets => AssetsEnabled,
        _ => false
    };
}
