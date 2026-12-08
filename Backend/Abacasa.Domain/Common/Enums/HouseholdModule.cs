namespace Abacasa.Domain.Common.Enums;

// Hanenin isteğe bağlı modülleri. Temel (her zaman açık): Özet, Harcamalar, Sabit ödemeler ve tanımlar.
// Kapalı modül: uçları 403, Özet'te ve toplamlarda yokmuş gibi; veri silinmez, açınca geri gelir.
// İleride mağaza satın almalarında modül anahtarı olarak kullanılır (ToKey).
public enum HouseholdModule
{
    Debts = 1,
    Donations = 2,
    // Bağış hedefleri ve emanetler; Bağışlar açıkken geçerli
    DonationExtras = 3,
    Budgets = 4,
    Ledger = 5,
    Vehicles = 6,
    Properties = 7,
    Assets = 8
}
