namespace Abacasa.Domain.Common.Enums;

public enum PropertyObligationType
{
    Dask = 1,
    HomeInsurance = 2,
    // Geçerlilik sonu = sözleşme bitişi
    LeaseContract = 3,
    // Mülke ait diğer giderler (aidat, tamir...). Geçerliliği yok: ValidUntil = Date; hatırlatma ve güncel kayıt dışı
    Other = 4
}
