using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Expenses.Common;
using Abacasa.Application.Features.Expenses.Dtos;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Linq;

namespace Abacasa.Application.Features.Expenses.Queries.ParseVoiceExpense;

// Sesli harcama cümlesini çözümler; kayıt oluşturmaz (kayıt POST /api/expenses ile yapılır).
// Kategoriler ve aktif ödeme araçları repository ile yüklenir (tenant filtresi otomatik).
public class ParseVoiceExpenseQueryHandler : IRequestHandler<ParseVoiceExpenseQuery, Result<VoiceExpenseParseDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public ParseVoiceExpenseQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Result<VoiceExpenseParseDto>> Handle(ParseVoiceExpenseQuery request, CancellationToken cancellationToken)
    {
        var text = request.Text!.Trim();

        var categories = (await _unitOfWork.Categories.GetAllAsync())
            .Select(c => new VoiceExpenseParser.NamedItem(c.Id, c.Name))
            .ToList();
        var paymentMethods = (await _unitOfWork.PaymentMethods.FindAsync(p => p.IsActive))
            .Select(p => new VoiceExpenseParser.NamedItem(p.Id, p.Name))
            .ToList();

        // Bugün Türkiye saatine göre
        var parsed = VoiceExpenseParser.Parse(text, AssetValuationRules.Today(), categories, paymentMethods);

        return Result<VoiceExpenseParseDto>.Success(new VoiceExpenseParseDto
        {
            Text = text,
            Date = parsed.Date,
            DateSpoken = parsed.DateSpoken,
            Amount = parsed.Amount,
            CategoryId = parsed.CategoryId,
            CategoryName = parsed.CategoryName,
            PaymentMethodId = parsed.PaymentMethodId,
            PaymentMethodName = parsed.PaymentMethodName,
            Description = parsed.Description,
            Missing = parsed.Missing.ToList()
        });
    }
}
