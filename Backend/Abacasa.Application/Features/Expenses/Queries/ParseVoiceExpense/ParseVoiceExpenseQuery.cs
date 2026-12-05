using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Expenses.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Expenses.Queries.ParseVoiceExpense;

public class ParseVoiceExpenseQuery : IRequest<Result<VoiceExpenseParseDto>>
{
    public string? Text { get; set; }
}
