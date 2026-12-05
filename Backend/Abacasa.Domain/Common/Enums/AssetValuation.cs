namespace Abacasa.Domain.Common.Enums;

// Mal varlığının TL karşılığının nasıl hesaplandığı
public enum AssetValuation
{
    // Güncel kur (CurrentRates); TRY için birim fiyat 1
    Currency = 1,
    // Hanenin fiyat listesi (AssetPrice)
    Price = 2,
    // Elle girilen değer
    Manual = 3
}
