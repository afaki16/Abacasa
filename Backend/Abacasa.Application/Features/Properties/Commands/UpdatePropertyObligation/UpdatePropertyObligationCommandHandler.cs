using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.UpdatePropertyObligation;

public class UpdatePropertyObligationCommandHandler : IRequestHandler<UpdatePropertyObligationCommand, Result<PropertyObligationDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public UpdatePropertyObligationCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    private Result<PropertyObligationDto> Invalid(string message) =>
        Result<PropertyObligationDto>.Failure(Error.Failure(ErrorCode.ValidationFailed, message));

    public async Task<Result<PropertyObligationDto>> Handle(UpdatePropertyObligationCommand request, CancellationToken cancellationToken)
    {
        var property = await _unitOfWork.Properties.GetByIdAsync(request.PropertyId);

        if (property == null)
            return Result<PropertyObligationDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        // İşlem bu mülke ait değilse bulunamadı sayılır
        var obligation = await _unitOfWork.PropertyObligations.GetByIdAsync(request.ObligationId);
        if (obligation == null || obligation.PropertyId != property.Id)
            return Result<PropertyObligationDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.obligationNotFound"]));

        // Bağlı harcama filtreli yüklenir; Harcamalar'dan silindiyse canlı sayılmaz
        Expense? expense = obligation.ExpenseId.HasValue
            ? await _unitOfWork.Expenses.GetByIdAsync(obligation.ExpenseId.Value)
            : null;

        if (expense != null)
        {
            // Canlı bağlı harcama işlemle aynı tarih ve tutara getirilir; CreateExpense yok sayılır
            if (!request.Amount.HasValue)
                return Invalid(_localizer["properties.amountRequiredWithExpense"]);

            expense.Date = request.Date;
            expense.Amount = request.Amount.Value;
            _unitOfWork.Expenses.Update(expense);
        }
        else if (request.CreateExpense)
        {
            var (created, error) = await PropertyObligationRules.BuildExpenseAsync(_unitOfWork, _localizer,
                property, request.Type, request.Date, request.Amount, request.CategoryId, request.PaymentMethodId, request.Note);
            if (error != null)
                return Invalid(error);

            await _unitOfWork.Expenses.AddAsync(created!);
            obligation.Expense = created;
            expense = created;
        }

        obligation.Type = request.Type;
        obligation.Date = request.Date;
        obligation.ValidUntil = PropertyObligationRules.ValidUntilFor(request.Type, request.Date, request.ValidUntil);
        obligation.Amount = request.Amount;
        obligation.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        _unitOfWork.PropertyObligations.Update(obligation);
        await _unitOfWork.SaveChangesAsync();

        var dto = _mapper.Map<PropertyObligationDto>(obligation);
        dto.HasExpense = expense != null;

        return Result<PropertyObligationDto>.Success(dto);
    }
}
