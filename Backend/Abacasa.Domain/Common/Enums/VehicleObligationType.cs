namespace Abacasa.Domain.Common.Enums;

public enum VehicleObligationType
{
    TrafficInsurance = 1,
    Kasko = 2,
    Inspection = 3,
    Mtv = 4,
    // Geçerlilik sonu = sonraki bakım tarihi
    Maintenance = 5,
    // Araca ait diğer giderler (liman, yedek parça, otopark...). Geçerliliği yok: ValidUntil = Date; hatırlatma ve güncel kayıt dışı
    Other = 6
}
