using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Expenses.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Expenses.Queries.GetExpenseEntryHints;

public class GetExpenseEntryHintsQuery : IRequest<Result<ExpenseEntryHintsDto>>
{
}
