namespace Abacasa.Infrastructure.Configuration
{
    public class SmtpSettings
    {
        public string Host { get; set; } = string.Empty;
        public int Port { get; set; } = 587;
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FromAddress { get; set; } = string.Empty;
        public string FromName { get; set; } = string.Empty;
        public bool EnableSsl { get; set; } = true;
        /// <summary>EHLO adı. smtp-relay.gmail.com FQDN ister; container'da makine adı rastgele id'dir.</summary>
        public string LocalDomain { get; set; } = "abacasa.app";
    }
}
