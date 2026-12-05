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
                // Önce düz metin, sonra HTML (istemci desteklediği son parçayı gösterir); metin alternatifi spam puanını da düşürür.
                message.Body = new BodyBuilder { TextBody = EmailTemplates.ToPlainText(body), HtmlBody = body }.ToMessageBody();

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

        private Task<Result> SendTemplateAsync(string to, string subject, string preheader, string content) =>
            SendEmailAsync(to, subject, EmailTemplates.Wrap(Esc(subject), Esc(preheader), content));

        private static string Hello(string? firstName) => string.IsNullOrWhiteSpace(firstName)
            ? "Merhaba,"
            : $"Merhaba <strong>{Esc(firstName)}</strong>,";

        public Task<Result> SendEmailConfirmationAsync(string email, string confirmationLink)
        {
            const string subject = "E-posta adresini doğrula";
            var content =
                EmailTemplates.Heading("E-posta adresini doğrula") +
                EmailTemplates.Paragraph("Abacasa'ya hoş geldin! Hesabını etkinleştirmek için e-posta adresini doğrulaman yeterli.") +
                EmailTemplates.CtaButton("E-postamı doğrula", Esc(confirmationLink)) +
                EmailTemplates.Muted("Hesabı sen oluşturmadıysan bu e-postayı yok sayabilirsin.");
            return SendTemplateAsync(email, subject, "Hesabını etkinleştirmek için tek adım kaldı.", content);
        }

        public Task<Result> SendPasswordResetAsync(string email, string firstName, string resetLink)
        {
            const string subject = "Şifreni sıfırla";
            var content =
                EmailTemplates.Heading("Şifreni sıfırla") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Paragraph("Hesabın için bir şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye dokun.") +
                EmailTemplates.CtaButton("Yeni şifre belirle", Esc(resetLink)) +
                EmailTemplates.Muted("Bu bağlantı <strong>30 dakika</strong> geçerlidir ve yalnızca bir kez kullanılabilir.") +
                EmailTemplates.Muted("İsteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.");
            return SendTemplateAsync(email, subject, "Yeni şifreni belirlemek için bağlantı 30 dakika geçerli.", content);
        }

        public Task<Result> SendAccountInvitationAsync(string email, string firstName, string invitationLink, int validHours)
        {
            const string subject = "Abacasa hesabın hazır";
            var content =
                EmailTemplates.Heading("Hesabın hazır") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Paragraph("Senin için bir Abacasa hesabı oluşturuldu. Şifreni belirleyip hemen giriş yapabilirsin.") +
                EmailTemplates.CtaButton("Şifremi belirle", Esc(invitationLink)) +
                EmailTemplates.Muted($"Bu bağlantı <strong>{validHours} saat</strong> geçerlidir. Süresi dolarsa yöneticinden daveti yeniden göndermesini iste.") +
                EmailTemplates.Muted("Böyle bir hesap beklemiyorsan bu e-postayı yok sayabilirsin.");
            return SendTemplateAsync(email, subject, "Şifreni belirleyip giriş yapabilirsin.", content);
        }

        public Task<Result> SendEmailChangeVerificationAsync(string newEmail, string firstName, string confirmLink, int validHours)
        {
            const string subject = "Yeni e-posta adresini doğrula";
            var content =
                EmailTemplates.Heading("Yeni e-posta adresini doğrula") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Paragraph("Abacasa hesabının e-posta adresini bu adresle değiştirmek istedin. Onaylamak için aşağıdaki düğmeye dokun.") +
                EmailTemplates.CtaButton("E-postamı onayla", Esc(confirmLink)) +
                EmailTemplates.Muted($"Bu bağlantı <strong>{validHours} saat</strong> geçerlidir. Onaylayana kadar eski adresinle giriş yapmaya devam edersin.") +
                EmailTemplates.Muted("İsteği sen yapmadıysan bu e-postayı yok sayabilirsin; e-posta adresin değişmez.");
            return SendTemplateAsync(newEmail, subject, "E-posta değişikliğini onaylaman gerekiyor.", content);
        }

        public Task<Result> SendEmailChangedNoticeAsync(string oldEmail, string firstName, string newEmail)
        {
            const string subject = "E-posta adresin değiştirildi";
            var content =
                EmailTemplates.Heading("E-posta adresin değiştirildi") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Paragraph("Abacasa hesabının e-posta adresi değiştirildi. Bundan sonra bu adresle giriş yapacaksın:") +
                EmailTemplates.Note($"<strong>{Esc(newEmail)}</strong>") +
                EmailTemplates.Note("Bu değişikliği sen yapmadıysan hesabın ele geçirilmiş olabilir. Hemen <a href=\"mailto:info@factech.app\" style=\"color:#9A3412;font-weight:700;\">info@factech.app</a> adresine yaz.", warning: true);
            return SendTemplateAsync(oldEmail, subject, "Hesabının e-posta adresi güncellendi.", content);
        }

        public Task<Result> SendPasswordCodeAsync(string email, string firstName, string code, int validMinutes)
        {
            const string subject = "Doğrulama kodun";
            var content =
                EmailTemplates.Heading("Doğrulama kodun") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Paragraph("Şifreni belirlemek için aşağıdaki kodu kullan:") +
                EmailTemplates.Code(Esc(code)) +
                EmailTemplates.Muted($"Kod <strong>{validMinutes} dakika</strong> geçerlidir ve yalnızca bir kez kullanılabilir.") +
                EmailTemplates.Muted("Kodu kimseyle paylaşma; Abacasa ekibi senden asla kod istemez. İsteği sen yapmadıysan bu e-postayı yok sayabilirsin.");
            // Önizlemeye kod yazılmaz: kilit ekranındaki bildirimde görünmesin.
            return SendTemplateAsync(email, subject, "Şifreni belirlemek için tek kullanımlık kod.", content);
        }

        public Task<Result> SendBruteForceAlertAsync(
            string email,
            string firstName,
            string ipAddress,
            int failureCount,
            int lockoutMinutes)
        {
            const string subject = "Hesabında şüpheli giriş denemeleri";
            var content =
                EmailTemplates.Heading("Şüpheli giriş denemeleri") +
                EmailTemplates.Paragraph(Hello(firstName)) +
                EmailTemplates.Note($"Hesabına <strong>{Esc(ipAddress)}</strong> IP adresinden <strong>{failureCount}</strong> başarısız giriş denemesi yapıldı. Güvenliğin için hesabın <strong>{lockoutMinutes} dakika</strong> süreyle geçici olarak kilitlendi.", warning: true) +
                EmailTemplates.Paragraph("<strong>Bu denemeler sana ait değilse:</strong>") +
                EmailTemplates.List(
                    "Kilit kalkınca şifreni hemen değiştir.",
                    "Profil › Oturumlar'dan tanımadığın cihazları kapat.",
                    "Aynı şifreyi başka sitelerde kullanıyorsan oralarda da değiştir.") +
                EmailTemplates.Muted("Denemeleri sen yaptıysan kilit süresi dolunca yeniden giriş yapabilirsin.");
            return SendTemplateAsync(email, subject, "Güvenliğin için hesabın geçici olarak kilitlendi.", content);
        }

        public Task<Result> SendHouseholdInvitationAsync(string email, string inviterName, string householdName, string roleLabel, string acceptLink)
        {
            var subject = $"{householdName} hanesine davet edildin";
            var content =
                EmailTemplates.Heading("Haneye davet edildin") +
                EmailTemplates.Paragraph($"<strong>{Esc(inviterName)}</strong> seni Abacasa'da <strong>{Esc(householdName)}</strong> hanesine <strong>{Esc(roleLabel)}</strong> olarak davet etti.") +
                EmailTemplates.Paragraph("Hanenin harcamalarını, ödemelerini ve bütçesini birlikte takip etmek için daveti kabul et.") +
                EmailTemplates.CtaButton("Daveti kabul et", Esc(acceptLink)) +
                EmailTemplates.Muted("Bu davet <strong>7 gün</strong> geçerlidir ve tek kullanımlıktır. Beklemiyorsan bu e-postayı yok sayabilirsin.");
            return SendTemplateAsync(email, subject, $"{inviterName} seni {householdName} hanesine davet etti.", content);
        }

        public Task<Result> SendWelcomeEmailAsync(string email, string userName)
        {
            const string subject = "Abacasa'ya hoş geldin";
            var content =
                EmailTemplates.Heading($"Hoş geldin, {Esc(userName)}!") +
                EmailTemplates.Paragraph("Hesabın hazır. Harcamalarını, sabit ödemelerini, borçlarını ve bağışlarını ailenle birlikte tek yerde takip etmeye başlayabilirsin.") +
                EmailTemplates.List(
                    "Haneni kur, kategorilerini gözden geçir.",
                    "Ailenden kişileri haneye davet et.",
                    "İlk harcamanı gir, Özet'te dönem toplamını gör.") +
                EmailTemplates.CtaButton("Abacasa'yı aç", "https://app.abacasa.app") +
                EmailTemplates.Muted("İyi kullanımlar!");
            return SendTemplateAsync(email, subject, "Hesabın hazır, ilk adımlar burada.", content);
        }
    }
}
