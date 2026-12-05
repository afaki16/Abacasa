using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Ledger.Dtos;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Ledger.Queries.GetLedgerYear;

public class GetLedgerYearQuery : IRequest<Result<LedgerYearDto>>
{
    public int Year { get; set; }

    // Kişi kırılımı: null ise hanenin tamamı; PersonId null ise kişiye bağlı olmayan (ortak) kayıtlar
    public OwnerScope? Owner { get; set; }
}
