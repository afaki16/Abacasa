using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.Users.Dtos;
using Abacasa.Application.Interfaces;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;

namespace Abacasa.Application.Features.Households.Common;

// Hane modülleri (aktif hanenin Tenant kaydında). Kapalı modülün uçları 403 döner; Özet ve toplamlarda yokmuş gibi
// davranır; veriler silinmez.
public static class HouseholdModules
{
    public static async Task<Tenant?> GetActiveTenantAsync(IUnitOfWork unitOfWork, ICurrentUserService currentUserService) =>
        currentUserService.TenantId is int tenantId ? await unitOfWork.Tenants.GetByIdAsync(tenantId) : null;

    public static async Task<bool> IsEnabledAsync(IUnitOfWork unitOfWork, ICurrentUserService currentUserService, HouseholdModule module)
    {
        var tenant = await GetActiveTenantAsync(unitOfWork, currentUserService);
        return tenant?.IsModuleEnabled(module) == true;
    }

    // Bağış hedefleri ve emanetler (DonationTargets, DonationFunds, emanetten dağıtım)
    public static Task<bool> IsDonationExtrasEnabledAsync(IUnitOfWork unitOfWork, ICurrentUserService currentUserService) =>
        IsEnabledAsync(unitOfWork, currentUserService, HouseholdModule.DonationExtras);

    // Etkin durumlar (alt modül üstüyle birlikte); /me ve modül güncelleme cevabı
    public static HouseholdModulesDto ToDto(Tenant tenant) => new()
    {
        Debts = tenant.IsModuleEnabled(HouseholdModule.Debts),
        Donations = tenant.IsModuleEnabled(HouseholdModule.Donations),
        DonationExtras = tenant.IsModuleEnabled(HouseholdModule.DonationExtras),
        Budgets = tenant.IsModuleEnabled(HouseholdModule.Budgets),
        Ledger = tenant.IsModuleEnabled(HouseholdModule.Ledger),
        Vehicles = tenant.IsModuleEnabled(HouseholdModule.Vehicles),
        Properties = tenant.IsModuleEnabled(HouseholdModule.Properties),
        Assets = tenant.IsModuleEnabled(HouseholdModule.Assets)
    };

    public static Error DisabledError(IJsonStringLocalizer localizer) =>
        Error.Failure(ErrorCode.Forbidden, localizer["households.moduleDisabled"], 403);
}
