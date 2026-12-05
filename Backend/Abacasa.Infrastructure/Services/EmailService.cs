using Abacasa.Application.Common.Results;
using Abacasa.Application.Interfaces;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Models;
using Abacasa.Infrastructure.Configuration;
using Abacasa.Infrastructure.Helpers;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using System.Net;

namespace Abacasa.Infrastructure.Services
{
    public class EmailService : IEmailService
    {
        private readonly SmtpSettings _smtp;
        private readonly ILogger<EmailService> _logger;

        public EmailService(IConfiguration configuration, ILogger<EmailService> logger)
        {
            _smtp = configuration.GetSection("NotificationService:Mail").Get<SmtpSettings>()
                    ?? new SmtpSettings();
            _logger = logger;
        }

        // Shortcut to keep template strings short.
        // EVERY user-supplied value embedded in HTML email content MUST go through this.
        // Without it, a user named "<a href='phishing.com'>click</a>" can turn a system
        // email into a phishing page.
        private static string Esc(string? value) => WebUtility.HtmlEncode(value ?? string.Empty);

        private const int SmtpTimeoutMs = 30_000;

        public async Task<Result> SendEmailAsync(string to, string subject, string body)
        {
            try
            {
                using var message = new MimeMessage();
                message.From.Add(new MailboxAddress(_smtp.FromName, _smtp.FromAddress));
                message.To.Add(MailboxAddress.Parse(to));
                message.Subject = subject;
                message.Body = new BodyBuilder { HtmlBody = body }.ToMessageBody();

                using var client = new SmtpClient { Timeout = SmtpTimeoutMs };
                // EHLO adı: Google SMTP relay FQDN olmayan EHLO'yu reddeder.
                if (!string.IsNullOrWhiteSpace(_smtp.LocalDomain))
                    client.LocalDomain = _smtp.LocalDomain;
                // 465 = doğrudan TLS; değilse EnableSsl STARTTLS demektir.
                var security = _smtp.Port == 465 ? SecureSocketOptions.SslOnConnect
                    : _smtp.EnableSsl ? SecureSocketOptions.StartTls
                    : SecureSocketOptions.None;
                await client.ConnectAsync(_smtp.Host, _smtp.Port, security);
                // IP izinli relay (smtp-relay.gmail.com) kimlik bilgisi almaz; yalnızca kullanıcı adı varsa giriş yapılır.
                if (!string.IsNullOrWhiteSpace(_smtp.Username))
                    await client.AuthenticateAsync(_smtp.Username, _smtp.Password);
                await client.SendAsync(message);
                await client.DisconnectAsync(true);

                _logger.LogInformation("E-posta gonderildi.");
                return Result.Success();
            }
            catch (Exception ex)
            {
                // Alıcı adresi ve konu (tek kullanımlık kod içerebilir) loglanmaz.
                _logger.LogError("E-posta gonderilemedi. Hata turu: {ErrorType}", ex.GetType().Name);
                return Result.Failure(Error.Failure(ErrorCode.ValidationFailed, "E-posta gonderilemedi."));
            }
        }

        public async Task<Result> SendEmailConfirmationAsync(string email, string confirmationLink)
        {
            const string subject = "E-posta Adresinizi Dogrulayin";

            var content = $@"
<h2 style=""color:#333;"">E-posta Dogrulama</h2>
<p>Hesabinizi aktif etmek icin asagidaki butona tiklayin.</p>
{EmailTemplates.CtaButton("E-postami Dogrula", Esc(confirmationLink))}
<p style=""color:#666;"">Bu istegi siz yapmadiysaniz dikkate almayin.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendPasswordResetAsync(string email, string firstName, string resetLink)
        {
            const string subject = "Sifre Sifirlama";

            var content = $@"
<h2 style=""color:#333;"">Sifre Sifirlama</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Sifrenizi sifirlamak icin asagidaki butona tiklayin.</p>
{EmailTemplates.CtaButton("Sifremi Sifirla", Esc(resetLink))}
<p style=""color:#666;"">Bu link <strong>30 dakika</strong> gecerlidir.</p>
<p style=""color:#666;"">Bu istegi siz yapmadiysaniz dikkate almayin.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendAccountInvitationAsync(string email, string firstName, string invitationLink, int validHours)
        {
            const string subject = "Hesabiniz Olusturuldu";

            var content = $@"
<h2 style=""color:#333;"">Hesabiniz Olusturuldu</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Sizin icin bir hesap olusturuldu. Sifrenizi belirleyip giris yapmak icin asagidaki butona tiklayin.</p>
{EmailTemplates.CtaButton("Sifremi Belirle", Esc(invitationLink))}
<p style=""color:#666;"">Bu link <strong>{validHours} saat</strong> gecerlidir. Suresi dolarsa yoneticinizden daveti tekrar gondermesini isteyin.</p>
<p style=""color:#666;"">Bu hesabi siz beklemiyorsaniz bu e-postayi dikkate almayin.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendEmailChangeVerificationAsync(string newEmail, string firstName, string confirmLink, int validHours)
        {
            const string subject = "Yeni E-posta Adresinizi Dogrulayin";

            var content = $@"
<h2 style=""color:#333;"">E-posta Degisikligi</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Hesabinizin e-posta adresini bu adres olarak degistirmek istediniz. Onaylamak icin asagidaki butona tiklayin.</p>
{EmailTemplates.CtaButton("E-postami Onayla", Esc(confirmLink))}
<p style=""color:#666;"">Bu link <strong>{validHours} saat</strong> gecerlidir. Onaylayana kadar eski e-posta adresinizle giris yapmaya devam edersiniz.</p>
<p style=""color:#666;"">Bu istegi siz yapmadiysaniz dikkate almayin; e-posta adresiniz degismez.</p>";

            return await SendEmailAsync(newEmail, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendEmailChangedNoticeAsync(string oldEmail, string firstName, string newEmail)
        {
            const string subject = "E-posta Adresiniz Degistirildi";

            var content = $@"
<h2 style=""color:#333;"">E-posta Adresiniz Degistirildi</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Hesabinizin e-posta adresi <strong>{Esc(newEmail)}</strong> olarak degistirildi. Bundan sonra bu adresle giris yapacaksiniz.</p>
<p style=""color:#666;"">Bu degisikligi siz yapmadiysaniz hesabiniz ele gecirilmis olabilir; hemen bizimle iletisime gecin.</p>";

            return await SendEmailAsync(oldEmail, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendPasswordCodeAsync(string email, string firstName, string code, int validMinutes)
        {
            const string subject = "Sifre Dogrulama Kodunuz";

            var content = $@"
<h2 style=""color:#333;"">Sifre Dogrulama Kodu</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Sifrenizi belirlemek icin asagidaki kodu kullanin:</p>
<p style=""font-size:32px;font-weight:700;letter-spacing:8px;color:#111;margin:24px 0;"">{Esc(code)}</p>
<p style=""color:#666;"">Bu kod <strong>{validMinutes} dakika</strong> gecerlidir ve yalnizca bir kez kullanilabilir.</p>
<p style=""color:#666;"">Bu istegi siz yapmadiysaniz dikkate almayin ve kodu kimseyle paylasmayin.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendBruteForceAlertAsync(
            string email,
            string firstName,
            string ipAddress,
            int failureCount,
            int lockoutMinutes)
        {
            const string subject = "Supheli Giris Aktivitesi Tespit Edildi";

            var content = $@"
<h2 style=""color:#333;"">Hesabinizda Supheli Aktivite</h2>
<p>Merhaba <strong>{Esc(firstName)}</strong>,</p>
<p>Hesabiniza <strong>{Esc(ipAddress)}</strong> IP adresinden <strong>{failureCount}</strong> basarisiz giris denemesi tespit edildi.</p>
<p>Guvenlik amaciyla hesabiniz <strong>{lockoutMinutes} dakika</strong> sureyle gecici olarak kilitlendi. Bu sure sonunda tekrar giris yapabilirsiniz.</p>

<h3 style=""color:#333;margin-top:24px;"">Bu islemi siz yapmadiysaniz:</h3>
<ul style=""color:#555;"">
  <li>Sifrenizi <strong>derhal degistirin</strong>.</li>
  <li>Hesap guvenliginizi gozden gecirin.</li>
  <li>Iki adimli dogrulama mevcut oldugunda etkinlestirin.</li>
</ul>

<h3 style=""color:#333;margin-top:24px;"">Guvenlik Ipuclari</h3>
<ul style=""color:#555;"">
  <li>Guclu ve benzersiz sifreler kullanin.</li>
  <li>Sifrenizi asla kimseyle paylasmayin.</li>
  <li>Phishing e-postalarina karsi dikkatli olun.</li>
</ul>

<p style=""color:#666;margin-top:24px;"">Guvenlik Ekibi</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }

        public async Task<Result> SendHouseholdInvitationAsync(string email, string inviterName, string householdName, string roleLabel, string acceptLink)
        {
            var subject = $"{householdName} hanesine davet";

            var content = $@"
<h2 style=""color:#333;"">Haneye Davet</h2>
<p><strong>{Esc(inviterName)}</strong> sizi <strong>{Esc(householdName)}</strong> hanesine <strong>{Esc(roleLabel)}</strong> olarak davet etti.</p>
<p>Daveti kabul etmek icin asagidaki butona tiklayin.</p>
{EmailTemplates.CtaButton("Daveti kabul et", Esc(acceptLink))}
<p style=""color:#666;"">Bu davet <strong>7 gun</strong> gecerlidir. Beklemiyorsaniz dikkate almayin.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(Esc(subject), content));
        }

        public async Task<Result> SendWelcomeEmailAsync(string email, string userName)
        {
            const string subject = "Hos Geldiniz!";

            var content = $@"
<h2 style=""color:#333;"">Hos Geldiniz, <strong>{Esc(userName)}</strong>!</h2>
<p>Hesabiniz basariyla olusturuldu. Artik platformumuzu kullanabilirsiniz.</p>
<p style=""color:#666;"">Iyi kullanimlar dileriz.</p>";

            return await SendEmailAsync(email, subject, EmailTemplates.Wrap(subject, content));
        }
    }
}