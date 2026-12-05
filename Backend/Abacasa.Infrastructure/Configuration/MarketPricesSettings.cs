namespace Abacasa.Infrastructure.Configuration
{
    // appsettings "MarketPrices" bölümü (otomatik varlık fiyatları işi)
    public class MarketPricesSettings
    {
        public bool Enabled { get; set; } = true;
        public string Url { get; set; } = "https://finans.truncgil.com/v3/today.json";
        public int IntervalHours { get; set; } = 1;
        public int TimeoutSeconds { get; set; } = 15;
    }
}
