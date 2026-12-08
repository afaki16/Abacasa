using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Users.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Households.Commands.UpdateHouseholdModules;

// Aktif hanenin modüllerini açar/kapatır; yalnızca gönderilen (null olmayan) alanlar değişir. Kapatmak veriyi silmez.
public class UpdateHouseholdModulesCommand : IRequest<Result<HouseholdModulesDto>>
{
    public bool? Debts { get; set; }
    public bool? Donations { get; set; }
    public bool? DonationExtras { get; set; }
    public bool? Budgets { get; set; }
    public bool? Ledger { get; set; }
    public bool? Vehicles { get; set; }
    public bool? Properties { get; set; }
    public bool? Assets { get; set; }
}
