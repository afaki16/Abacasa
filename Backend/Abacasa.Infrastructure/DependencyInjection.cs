using Abacasa.Application.Interfaces;
using Abacasa.Application.Common.Localization;
using Abacasa.Infrastructure.Localization;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Infrastructure.Persistence;
using Abacasa.Infrastructure.Persistence.Erasure;
using Abacasa.Infrastructure.Identity;
using Abacasa.Infrastructure.Repositories;
using Abacasa.Infrastructure.Services;
using Abacasa.Infrastructure.Services.Storage;
using Abacasa.Infrastructure.Configuration;
using Abacasa.Infrastructure.Authorization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using System.Reflection;
using System.Text;

namespace Abacasa.Infrastructure
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
        {
        // Add DbContext
        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseNpgsql(configuration.GetConnectionString("DefaultConnection")));

        // Add Repositories
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddRepositories(typeof(DependencyInjection).Assembly);


        // Add Memory Cache
        services.AddMemoryCache();

        // Localization — registered before JWT setup because the JWT challenge/forbidden
        // events resolve IJsonStringLocalizer to return localized error messages.
        services.AddSingleton<IJsonStringLocalizer, JsonStringLocalizer>();

        // Add Services
        services.AddScoped<IPasswordService, PasswordService>();
        services.AddScoped<IAuthService, JwtService>();
        services.AddScoped<IRevokedSessionService, RevokedSessionService>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddScoped<IOtpService, OtpService>();
        services.AddSingleton<IPhoneNumberService, PhoneNumberService>();
        services.AddScoped<IAccountInvitationService, AccountInvitationService>();

        // File storage: Storage:Provider = "Local" (default, server disk) or "S3" (any S3-compatible service)
        var storageSettings = configuration.GetSection("Storage").Get<StorageSettings>() ?? new StorageSettings();
        if (storageSettings.IsS3)
        {
            services.AddSingleton<IFileStorage>(_ => new S3FileStorage(storageSettings.S3));
        }
        else if (string.Equals(storageSettings.Provider, StorageSettings.LocalProvider, StringComparison.OrdinalIgnoreCase))
        {
            var localRoot = Path.Combine(environment.ContentRootPath, storageSettings.Local.Path);
            services.AddSingleton<IFileStorage>(_ => new LocalFileStorage(localRoot, storageSettings.Local));
        }
        else
        {
            throw new InvalidOperationException($"Unknown Storage:Provider {storageSettings.Provider}. Use Local or S3.");
        }
        services.AddSingleton<IImageProcessor, ImageProcessor>();
        services.AddScoped<IBruteForceProtectionService, BruteForceProtectionService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IPermissionService, PermissionService>();
        services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();
        services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();

        // KVKK imha işi (süresi geçmiş soft-deleted veri, kullanıcı anonimleştirme, token ve giriş denemeleri),
        // hane silme ve hesap anonimleştirme
        services.AddScoped<IHouseholdEraser, HouseholdEraser>();
        services.AddScoped<IUserAnonymizer, UserAnonymizer>();
        services.AddSingleton<ILegalVersions, LegalVersions>();
        services.AddScoped<IDataExportService, DataExportService>();

        // TCMB döviz satış kurları (global MarketRates)
        services.AddScoped<IMarketRateFetcher, TcmbRateFetcher>();
        services.AddHostedService<TcmbRateService>();

        // Otomatik varlık fiyatları (finans.truncgil.com; global MarketPrices)
        services.AddHttpClient(TruncgilPriceFetcher.HttpClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(configuration.GetSection("MarketPrices").Get<MarketPricesSettings>()?.TimeoutSeconds ?? 15);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Abacasa");
        });
        services.AddScoped<IMarketPriceFetcher, TruncgilPriceFetcher>();
        services.AddHostedService<MarketPriceService>();
        services.AddScoped<IDataRetentionRunner, DataRetentionRunner>();
        services.AddHostedService<DataRetentionService>();

        // Add JWT Authentication
        AddJwtAuthentication(services, configuration, environment);

            return services;
    }

    public static void AddRepositories(this IServiceCollection services, Assembly assembly)
    {
        var repositoryTypes = assembly.GetTypes()
            .Where(t => t.IsClass && !t.IsAbstract && t.GetInterfaces().Any(i => i.Name.EndsWith("Repository")));

        foreach (var type in repositoryTypes)
        {
            var interfaceType = type.GetInterfaces().First(i => i.Name.EndsWith("Repository"));
            services.TryAddScoped(interfaceType, type);
        }
    }

        private static void AddJwtAuthentication(IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
        {
            var jwtSettings = configuration.GetSection("JwtSettings");
            var key = Encoding.UTF8.GetBytes(jwtSettings["SecretKey"]);

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.RequireHttpsMetadata = !environment.IsDevelopment();
                options.SaveToken = true;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwtSettings["Issuer"],
                    ValidAudience = jwtSettings["Audience"],
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ClockSkew = TimeSpan.FromSeconds(30) // Tolerate small clock drift between server instances
                };

                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var userIdClaim = context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                        var iatClaim = context.Principal?.FindFirst("iat")?.Value
                            ?? context.Principal?.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Iat)?.Value;

                        if (string.IsNullOrEmpty(userIdClaim) || string.IsNullOrEmpty(iatClaim)
                            || !int.TryParse(userIdClaim, out var userId)
                            || !long.TryParse(iatClaim, out var iatUnix))
                        {
                            return;
                        }

                        var tokenIssuedAt = DateTimeOffset.FromUnixTimeSeconds(iatUnix).UtcDateTime;

                        // Token'daki aktif hanede canlı üyelik olmalı; üyelik silinince bir sonraki istek 401 olur
                        int? tenantId = int.TryParse(context.Principal?.FindFirst("tenant_id")?.Value, out var tid) ? tid : null;

                        var revokedSessionService = context.HttpContext.RequestServices.GetService<IRevokedSessionService>();
                        if (revokedSessionService == null)
                        {
                            return;
                        }

                        var session = await revokedSessionService.CheckSessionAsync(userId, tokenIssuedAt, tenantId);
                        if (session.IsRevoked)
                        {
                            context.Fail("Session has been revoked");
                            return;
                        }

                        // Enforced by PasswordChangeRequiredMiddleware in the API project.
                        if (session.MustChangePassword
                            && context.Principal?.Identity is System.Security.Claims.ClaimsIdentity identity)
                        {
                            identity.AddClaim(new System.Security.Claims.Claim(
                                Abacasa.Domain.Constants.AuthClaimTypes.MustChangePassword, "true"));
                        }
                    },
                    OnChallenge = context =>
                    {
                        context.HandleResponse();
                        context.Response.StatusCode = 401;
                        context.Response.ContentType = "application/json";

                        var localizer = context.HttpContext.RequestServices
                            .GetRequiredService<IJsonStringLocalizer>();

                        var result = System.Text.Json.JsonSerializer.Serialize(new
                        {
                            success = false,
                            error = new
                            {
                                status = 401,
                                code = 1012, // ErrorCode.Unauthorized
                                errors = new Dictionary<string, string[]>
                                {
                                    { "error", new[] { localizer["auth.unauthorized"] } }
                                }
                            }
                        });
                        return context.Response.WriteAsync(result);
                    },
                    OnForbidden = context =>
                    {
                        context.Response.StatusCode = 403;
                        context.Response.ContentType = "application/json";

                        var localizer = context.HttpContext.RequestServices
                            .GetRequiredService<IJsonStringLocalizer>();

                        var result = System.Text.Json.JsonSerializer.Serialize(new
                        {
                            success = false,
                            error = new
                            {
                                status = 403,
                                code = 1011, // ErrorCode.Forbidden
                                errors = new Dictionary<string, string[]>
                                {
                                    { "error", new[] { localizer["auth.forbidden"] } }
                                }
                            }
                        });
                        return context.Response.WriteAsync(result);
                    }
                };
            });

            services.AddAuthorization();
        }
    }
} 
