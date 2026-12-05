using Abacasa.Application.Interfaces;
using Abacasa.Infrastructure.Configuration;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Abacasa.Infrastructure.Services
{
    /// <summary>
    /// Otomatik varlık fiyatları işi: açılışta ve her IntervalHours'ta TruncgilPriceFetcher'ı çalıştırır.
    /// Hata (ağ, biçim) loglanır, son bilinen değerler kalır ve bir sonraki çalışma beklenir; uygulama etkilenmez.
    /// </summary>
    public class MarketPriceService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly MarketPricesSettings _settings;
        private readonly ILogger<MarketPriceService> _logger;

        public MarketPriceService(IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<MarketPriceService> logger)
        {
            _scopeFactory = scopeFactory;
            _settings = configuration.GetSection("MarketPrices").Get<MarketPricesSettings>() ?? new MarketPricesSettings();
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_settings.Enabled)
            {
                _logger.LogInformation("Piyasa fiyatlari isi kapali.");
                return;
            }

            try
            {
                // Açılışı bekletmemek için ilk çekiş arka planda başlar
                await Task.Yield();
                await RunOnceAsync(stoppingToken);

                using var timer = new PeriodicTimer(TimeSpan.FromHours(Math.Max(1, _settings.IntervalHours)));
                while (await timer.WaitForNextTickAsync(stoppingToken))
                    await RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                // Uygulama kapanıyor
            }
        }

        private async Task RunOnceAsync(CancellationToken stoppingToken)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                await scope.ServiceProvider.GetRequiredService<IMarketPriceFetcher>().RefreshAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Piyasa fiyatlari alinamadi; son bilinen degerler kaliyor, bir sonraki calismada yeniden denenecek.");
            }
        }
    }
}
