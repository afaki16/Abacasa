using Abacasa.Infrastructure;
using Abacasa.Infrastructure.Services.Storage;
using Abacasa.Application.Interfaces;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Abacasa.Infrastructure.Persistence;
using Abacasa.Application;
using Abacasa.API.Extensions;
using Abacasa.API.Middleware;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Localization;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Net;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

// Suppress "Server: Kestrel" header so the runtime cannot be fingerprinted.
builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;
});

// Add services to the container.
builder.Services.AddControllers()
    .AddJsonOptions(opts =>
    {
        // Enum'lar yanıtlarda isim olarak yazılır ("TRY", "Active"), sayı değil. İsteklerde hem
        // isim hem sayı kabul edilir. Hata kodları (ErrorCode) özellik seviyesinde sayıya
        // sabitlenmiştir (bkz. Error.Code, ErrorResponse.Code).
        opts.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

// Add HttpContextAccessor
builder.Services.AddHttpContextAccessor();

// Configure Forwarded Headers (so backend trusts X-Forwarded-* from Nginx/reverse proxy)
// SECURITY: Only trust private/Docker network ranges. Never add public IP ranges here —
// doing so allows IP spoofing from any client that can reach the backend directly.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor
                             | ForwardedHeaders.XForwardedProto;

    // Clear default networks/proxies; add explicit trusted ranges below.
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();

    // Docker bridge / private LAN ranges where the reverse proxy lives.
    options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("172.16.0.0"), 12));   // Docker default bridge
    options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("10.0.0.0"), 8));      // Common private range
    options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("192.168.0.0"), 16));  // Common private range
    // IPv6 unique local (Docker networks with IPv6 enabled, e.g. the shared edge network fd00:ed9e::/64).
    // Without this, a proxy reaching us over IPv6 would be untrusted and every client would share its IP.
    options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("fc00::"), 7));

    // Limit forwarded header processing to the immediate proxy hop.
    options.ForwardLimit = 2;
});

// Add Application services (MediatR, AutoMapper, FluentValidation)
builder.Services.AddApplication();

// Add Infrastructure services
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

// Request localization — supports "Accept-Language: tr" or "Accept-Language: en" header.
// Default culture is tr. Falls back to default if browser sends an unsupported culture.
builder.Services.Configure<RequestLocalizationOptions>(options =>
{
    var supportedCultures = new[]
    {
        new CultureInfo("tr"),
        new CultureInfo("en")
    };
    options.DefaultRequestCulture = new RequestCulture("tr");
    options.SupportedCultures = supportedCultures;
    options.SupportedUICultures = supportedCultures;
});

builder.Services.AddApiServices(builder.Configuration);
// Global exception handlers - specific first, generic last.
builder.Services.AddExceptionHandler<ValidationExceptionHandler>();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// Rate limiting (memory-based, per-IP). Limits are looser in Development
// to keep manual testing painless; Staging/Production stay strict.
builder.Services.AddRateLimiting(builder.Environment);

builder.Services.AddHealthChecks().AddDbContextCheck<ApplicationDbContext>();

// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Configuration.ValidateRequiredSettings(builder.Environment);
builder.Configuration.ValidateCorsSettings(builder.Environment);

var app = builder.Build();

// MUST be first: rewrite RemoteIpAddress / scheme from forwarded headers
// before any downstream middleware (logging, auth, rate-limiting) reads them.
app.UseForwardedHeaders();

// Exception handlers come right after forwarded headers so they can log
// the correct client IP, but before anything that might throw.
app.UseExceptionHandler();

// Configure the HTTP request pipeline.
// Swagger is exposed in Development and Staging only. Production keeps the API surface hidden.

if (app.Environment.IsDevelopment() || app.Environment.IsStaging())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseMiddleware<RequestLoggingMiddleware>();

// HTTPS redirection only outside Development (local dev runs over HTTP).
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseRouting();

// Request localization must run after routing but before authentication, because the
// JWT challenge/forbidden events resolve the localizer using the request's CurrentUICulture.
app.UseRequestLocalization();

// Security headers run after routing so they apply to every response,
// including auth failures and route-not-found responses.
app.UseSecurityHeaders();

// Locally stored uploads (Storage:Provider = Local). Only image types are served; keys are
// unique per upload, so responses are cached forever. The sandbox CSP keeps a file opened
// directly from ever running script.
if (app.Services.GetRequiredService<IFileStorage>() is LocalFileStorage localStorage)
{
    var uploadContentTypes = new FileExtensionContentTypeProvider(new Dictionary<string, string>
    {
        [".webp"] = "image/webp",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
    });
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(localStorage.RootPath),
        RequestPath = localStorage.RequestPath,
        ContentTypeProvider = uploadContentTypes,
        OnPrepareResponse = ctx =>
        {
            var headers = ctx.Context.Response.Headers;
            headers["Cache-Control"] = "public, max-age=31536000, immutable";
            headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
            headers["Cross-Origin-Resource-Policy"] = "cross-origin";
        },
    });
}

// Add CORS middleware (must be before authentication)
app.UseCors("DefaultCorsPolicy");

// Rate limiting runs before authentication so unauthenticated traffic
// (login, register, forgot-password) is also throttled.
app.UseRateLimiter();

// Authentication and Authorization (order is important)
app.UseAuthentication();
app.UseAuthorization();

// Users flagged MustChangePassword may only reach endpoints marked [AllowWhenPasswordChangeRequired]
app.UseMiddleware<PasswordChangeRequiredMiddleware>();

app.MapControllers();
app.MapHealthChecks("/health").AllowAnonymous();

// Apply pending migrations automatically
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    await db.Database.MigrateAsync();
}

// Seed data only if database is empty
await SeedData.SeedAsyncIfEmpty(app.Services);

// Her başlatmada eksik permission'ları ekle, sistem izinlerini SuperAdmin/Admin'e ata,
// hane rollerinin izinlerini koddaki tanıma eşitle
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<Abacasa.Infrastructure.Persistence.ApplicationDbContext>();
    await Abacasa.Infrastructure.Persistence.SeedData.SeedPermissionsAsync(context);
    await Abacasa.Infrastructure.Persistence.SeedData.EnsureSystemRolesHaveAllPermissionsAsync(context);
    await Abacasa.Infrastructure.Persistence.SeedData.SyncHouseholdRolesAsync(context);

    var permissionService = scope.ServiceProvider.GetRequiredService<Abacasa.Application.Interfaces.IPermissionService>();
    permissionService.ClearRolePermissionCache();
}

app.Run();
