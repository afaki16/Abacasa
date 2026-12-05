using Abacasa.Application.Interfaces;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Constants;
using Abacasa.Domain.Entities;
using Abacasa.Infrastructure.Configuration;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Globalization;
using System.Text.Json;

namespace Abacasa.Infrastructure.Services;

// finans.truncgil.com/v3/today.json: kökte "Update_Date" (İstanbul saati, "yyyy-MM-dd HH:mm:ss") ve anahtar başına
// { "Buying": "5.974,65", "Selling": "5.975,48", ... }. Sayılar Türkçe biçimli; "$" ile başlayanlar (ons) okunmaz.
// Yalnızca MarketPriceSources anahtarları yazılır; okunamayan anahtar atlanır (son bilinen değer kalır).
public class TruncgilPriceFetcher : IMarketPriceFetcher
{
    public const string HttpClientName = "MarketPrices";

    // Türkiye saati UTC+3 (yaz saati uygulanmıyor)
    private static readonly TimeSpan IstanbulOffset = TimeSpan.FromHours(3);

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IUnitOfWork _unitOfWork;
    private readonly MarketPricesSettings _settings;
    private readonly ILogger<TruncgilPriceFetcher> _logger;

    public TruncgilPriceFetcher(IHttpClientFactory httpClientFactory, IUnitOfWork unitOfWork, IConfiguration configuration,
        ILogger<TruncgilPriceFetcher> logger)
    {
        _httpClientFactory = httpClientFactory;
        _unitOfWork = unitOfWork;
        _settings = configuration.GetSection("MarketPrices").Get<MarketPricesSettings>() ?? new MarketPricesSettings();
        _logger = logger;
    }

    public async Task<int> RefreshAsync(CancellationToken cancellationToken = default)
    {
        var client = _httpClientFactory.CreateClient(HttpClientName);
        var json = await client.GetStringAsync(_settings.Url, cancellationToken);

        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        if (root.ValueKind != JsonValueKind.Object)
            throw new FormatException("Piyasa fiyatları JSON kökü nesne değil");

        var now = DateTime.UtcNow;
        var sourceUpdatedAt = ParseUpdateDate(root) ?? now;

        var existing = (await _unitOfWork.MarketPrices.GetAllTrackedAsync())
            .GroupBy(p => p.Key)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);

        var written = 0;
        foreach (var source in MarketPriceSources.All)
        {
            if (!root.TryGetProperty(source.Key, out var item) || item.ValueKind != JsonValueKind.Object
                || !TurkishNumber.TryParse(ReadString(item, "Buying"), out var buying)
                || !TurkishNumber.TryParse(ReadString(item, "Selling"), out var selling)
                || buying <= 0 || selling <= 0)
            {
                _logger.LogWarning("Piyasa fiyati okunamadi: {Key}", source.Key);
                continue;
            }

            buying = Math.Round(buying, 4, MidpointRounding.AwayFromZero);
            selling = Math.Round(selling, 4, MidpointRounding.AwayFromZero);

            if (existing.TryGetValue(source.Key, out var price))
            {
                price.Buying = buying;
                price.Selling = selling;
                price.SourceUpdatedAt = sourceUpdatedAt;
                price.FetchedAt = now;
                _unitOfWork.MarketPrices.Update(price);
            }
            else
            {
                await _unitOfWork.MarketPrices.AddAsync(new MarketPrice
                {
                    Key = source.Key,
                    Buying = buying,
                    Selling = selling,
                    SourceUpdatedAt = sourceUpdatedAt,
                    FetchedAt = now
                });
            }
            written++;
        }

        if (written == 0)
            throw new FormatException("Piyasa fiyatları JSON'unda izinli anahtar okunamadı");

        await _unitOfWork.SaveChangesAsync();

        _logger.LogInformation("Piyasa fiyatlari yazildi: {Count}/{Total} anahtar, kaynak zamani {UpdatedAt:o}",
            written, MarketPriceSources.All.Count, sourceUpdatedAt);
        return written;
    }

    // "Update_Date" İstanbul saatidir; UTC'ye çevrilir. Yoksa ya da okunamazsa null (çekiş zamanı kullanılır)
    private static DateTime? ParseUpdateDate(JsonElement root)
    {
        var text = ReadString(root, "Update_Date");
        if (text == null || !DateTime.TryParseExact(text.Trim(), "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var local))
            return null;
        return DateTime.SpecifyKind(local - IstanbulOffset, DateTimeKind.Utc);
    }

    private static string? ReadString(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
}
