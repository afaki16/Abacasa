using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;
using System;

namespace Abacasa.Application.Features.Properties.Commands.UpdatePropertyObligation;

public class UpdatePropertyObligationCommand : IRequest<Result<PropertyObligationDto>>
{
    public int PropertyId { get; set; }
    public int ObligationId { get; set; }
    public PropertyObligationType Type { get; set; }
    public DateOnly Date { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? Amount { get; set; }
    public string? Note { get; set; }
    public bool CreateExpense { get; set; }
    public int? CategoryId { get; set; }
    public int? PaymentMethodId { get; set; }
}
