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

namespace Abacasa.Application.Features.Properties.Commands.CreatePropertyObligation;

public class CreatePropertyObligationCommandHandler : IRequestHandler<CreatePropertyObligationCommand, Result<PropertyObligationDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public CreatePropertyObligationCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<PropertyObligationDto>> Handle(CreatePropertyObligationCommand request, CancellationToken cancellationToken)
    {
        // Filtreli yükleme; başka hanenin mülkü bulunamaz
        var property = await _unitOfWork.Properties.GetByIdAsync(request.PropertyId);

        if (property == null)
            return Result<PropertyObligationDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        // TenantId ApplicationDbContext tarafından atanır
        var obligation = new PropertyObligation
        {
            PropertyId = property.Id,
            Type = request.Type,
            Date = request.Date,
            ValidUntil = PropertyObligationRules.ValidUntilFor(request.Type, request.Date, request.ValidUntil),
            Amount = request.Amount,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim()
        };

        // "Harcama olarak da kaydet": harcama işlemle aynı SaveChanges içinde oluşur, id'si ExpenseId'ye yazılır
        if (request.CreateExpense)
        {
            var (expense, error) = await PropertyObligationRules.BuildExpenseAsync(_unitOfWork, _localizer,
                property, request.Type, request.Date, request.Amount, request.CategoryId, request.PaymentMethodId, request.Note);
            if (error != null)
                return Result<PropertyObligationDto>.Failure(Error.Failure(ErrorCode.ValidationFailed, error));

            await _unitOfWork.Expenses.AddAsync(expense!);
            obligation.Expense = expense;
        }

        await _unitOfWork.PropertyObligations.AddAsync(obligation);
        await _unitOfWork.SaveChangesAsync();

        var dto = _mapper.Map<PropertyObligationDto>(obligation);
        dto.HasExpense = obligation.ExpenseId.HasValue;

        return Result<PropertyObligationDto>.Success(dto);
    }
}
