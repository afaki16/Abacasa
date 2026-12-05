using System.Text.RegularExpressions;

namespace Abacasa.Infrastructure.Helpers
{
    /// <summary>
    /// Abacasa e-posta şablonu: logolu başlık, beyaz kart, marka renginde düğme, FacTech altbilgisi.
    /// E-posta istemcileri için tablo düzeni ve satır içi stil kullanılır (Gmail &lt;style&gt; bloklarını kısıtlar).
    /// Parametrelere gelen kullanıcı verisi çağıran tarafta HtmlEncode edilmiş olmalıdır.
    /// </summary>
    public static partial class EmailTemplates
    {
        private const string Brand = "#0A5BE8";
        private const string BrandDeep = "#0044E1";
        private const string Text = "#0F172A";
        private const string MutedColor = "#64748B";
        private const string Border = "#E2E8F0";
        private const string Page = "#F1F5FB";
        private const string Font = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
        private const string LogoUrl = "https://abacasa.app/apple-touch-icon.png";
        private const string SiteUrl = "https://abacasa.app";

        /// <param name="title">Belge başlığı (konu).</param>
        /// <param name="preheader">Gelen kutusunda konunun yanında görünen kısa özet.</param>
        /// <param name="content">Kart içeriği (Heading, Paragraph, CtaButton … ile kurulur).</param>
        public static string Wrap(string title, string preheader, string content) => $@"<!DOCTYPE html>
<html lang=""tr"">
<head>
  <meta charset=""UTF-8"">
  <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
  <meta name=""color-scheme"" content=""light"">
  <meta name=""supported-color-schemes"" content=""light"">
  <title>{title}</title>
</head>
<body style=""margin:0;padding:0;background:{Page};font-family:{Font};-webkit-text-size-adjust:100%;"">
  <div style=""display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;"">{preheader}&#8203;&#160;&#8203;&#160;&#8203;&#160;&#8203;&#160;&#8203;&#160;&#8203;&#160;</div>
  <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background:{Page};"">
    <tr>
      <td align=""center"" style=""padding:32px 16px;"">
        <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""max-width:560px;"">
          <!-- Başlık: logo + ad -->
          <tr>
            <td style=""padding:0 4px 20px;"">
              <a href=""{SiteUrl}"" style=""text-decoration:none;color:{Text};"">
                <img src=""{LogoUrl}"" width=""40"" height=""40"" alt=""Abacasa"" style=""display:inline-block;vertical-align:middle;border:0;border-radius:10px;"">
                <span style=""display:inline-block;vertical-align:middle;margin-left:10px;font-size:20px;font-weight:800;letter-spacing:-0.3px;color:{Text};"">Abacasa</span>
              </a>
            </td>
          </tr>
          <!-- Kart -->
          <tr>
            <td style=""background:#FFFFFF;border:1px solid {Border};border-radius:16px;overflow:hidden;"">
              <div style=""height:4px;background:{Brand};background-image:linear-gradient(90deg,{BrandDeep},{Brand},#0593FE);font-size:0;line-height:0;"">&#160;</div>
              <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"">
                <tr>
                  <td style=""padding:36px 36px 32px;color:{Text};font-size:15px;line-height:1.65;"">
                    {content}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Altbilgi -->
          <tr>
            <td style=""padding:24px 8px 0;text-align:center;color:{MutedColor};font-size:12px;line-height:1.6;"">
              Bu e-postayı Abacasa hesabınla ilgili bir işlem nedeniyle aldın.<br>
              Sorun ya da önerin için <a href=""mailto:info@factech.app"" style=""color:{Brand};text-decoration:none;"">info@factech.app</a><br>
              <span style=""display:inline-block;margin-top:10px;"">Abacasa bir <a href=""https://factech.app"" style=""color:{MutedColor};font-weight:600;text-decoration:none;"">FacTech</a> ürünüdür · <a href=""{SiteUrl}"" style=""color:{MutedColor};text-decoration:none;"">abacasa.app</a></span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>";

        public static string Heading(string text) =>
            $@"<h1 style=""margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:800;letter-spacing:-0.3px;color:{Text};"">{text}</h1>";

        public static string Paragraph(string html) =>
            $@"<p style=""margin:0 0 14px;color:#334155;"">{html}</p>";

        public static string Muted(string html) =>
            $@"<p style=""margin:0 0 10px;color:{MutedColor};font-size:13px;line-height:1.6;"">{html}</p>";

        /// <summary>Marka renginde düğme + düğme çalışmazsa kopyalanacak bağlantı.</summary>
        public static string CtaButton(string text, string url) => $@"
<table role=""presentation"" cellpadding=""0"" cellspacing=""0"" style=""margin:26px 0 22px;"">
  <tr>
    <td style=""border-radius:10px;background:{Brand};"">
      <a href=""{url}"" style=""display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;"">{text}</a>
    </td>
  </tr>
</table>
<p style=""margin:0 0 18px;color:{MutedColor};font-size:12px;line-height:1.6;word-break:break-all;"">Düğme çalışmazsa bu bağlantıyı tarayıcına yapıştır:<br><a href=""{url}"" style=""color:{Brand};text-decoration:none;"">{url}</a></p>";

        /// <summary>Tek kullanımlık kod kutusu.</summary>
        public static string Code(string code) => $@"
<div style=""margin:22px 0;padding:18px 12px;background:#EEF4FF;border:1px solid #D6E4FF;border-radius:12px;text-align:center;font-size:32px;font-weight:800;letter-spacing:10px;color:{BrandDeep};font-family:'SFMono-Regular',Consolas,Menlo,monospace;"">{code}</div>";

        /// <summary>Bilgi kutusu (ör. değişen e-posta adresi, uyarı).</summary>
        public static string Note(string html, bool warning = false) =>
            $@"<div style=""margin:18px 0;padding:14px 16px;border-radius:12px;font-size:14px;line-height:1.6;background:{(warning ? "#FFF7ED" : "#F8FAFC")};border:1px solid {(warning ? "#FED7AA" : Border)};color:{(warning ? "#9A3412" : "#334155")};"">{html}</div>";

        public static string List(params string[] items) =>
            $@"<ul style=""margin:0 0 14px;padding-left:20px;color:#334155;"">{string.Concat(items.Select(i => $@"<li style=""margin:0 0 6px;"">{i}</li>"))}</ul>";

        public static string Divider() =>
            $@"<div style=""height:1px;background:{Border};margin:22px 0;font-size:0;line-height:0;"">&#160;</div>";

        /// <summary>HTML gövdeden düz metin alternatifi (spam filtreleri ve metin istemcileri için).</summary>
        public static string ToPlainText(string html)
        {
            var text = HiddenRegex().Replace(html, "");
            text = LinkRegex().Replace(text, m => m.Groups[2].Value == m.Groups[1].Value ? m.Groups[1].Value : $"{m.Groups[2].Value} ({m.Groups[1].Value})");
            text = BreakRegex().Replace(text, "\n");
            text = TagRegex().Replace(text, "");
            text = System.Net.WebUtility.HtmlDecode(text).Replace("​", "").Replace(" ", " ");
            text = SpacesRegex().Replace(text, " ");
            text = BlankLinesRegex().Replace(text, "\n\n");
            return string.Join("\n", text.Split('\n').Select(l => l.Trim())).Trim();
        }

        [GeneratedRegex(@"<(head|title|style)[^>]*>.*?</\1>|<div style=""display:none[^>]*>.*?</div>", RegexOptions.Singleline | RegexOptions.IgnoreCase)]
        private static partial Regex HiddenRegex();
        [GeneratedRegex(@"<a [^>]*href=""([^""]+)""[^>]*>(.*?)</a>", RegexOptions.Singleline | RegexOptions.IgnoreCase)]
        private static partial Regex LinkRegex();
        [GeneratedRegex(@"<br\s*/?>|</(p|div|h1|h2|h3|li|tr|table)>", RegexOptions.IgnoreCase)]
        private static partial Regex BreakRegex();
        [GeneratedRegex(@"<[^>]+>")]
        private static partial Regex TagRegex();
        [GeneratedRegex(@"[ \t]+")]
        private static partial Regex SpacesRegex();
        [GeneratedRegex(@"\n\s*\n+")]
        private static partial Regex BlankLinesRegex();
    }
}
