using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.DeletePropertyObligation;

public class DeletePropertyObligationCommandHandler : IRequestHandler<DeletePropertyObligationCommand, Result<bool>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJsonStringLocalizer _localizer;

    public DeletePropertyObligationCommandHandler(IUnitOfWork unitOfWork, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _localizer = localizer;
    }

    public async Task<Result<bool>> Handle(DeletePropertyObligationCommand request, CancellationToken cancellationToken)
    {
        var property = await _unitOfWork.Properties.GetByIdAsync(request.PropertyId);

        if (property == null)
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        // İşlem bu mülke ait değilse bulunamadı sayılır
        var obligation = await _unitOfWork.PropertyObligations.GetByIdAsync(request.ObligationId);
        if (obligation == null || obligation.PropertyId != property.Id)
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.obligationNotFound"]));

        // Canlı bağlı harcama da aynı SaveChanges içinde silinir
        if (obligation.ExpenseId.HasValue)
        {
            var expense = await _unitOfWork.Expenses.GetByIdAsync(obligation.ExpenseId.Value);
            if (expense != null)
                _unitOfWork.Expenses.SoftDelete(expense);
        }

        _unitOfWork.PropertyObligations.SoftDelete(obligation);
        await _unitOfWork.SaveChangesAsync();

        return Result<bool>.Success(true);
    }
}
