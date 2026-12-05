using System.Globalization;
using System.Linq;

namespace Abacasa.Infrastructure.Services;

// Türkçe biçimli sayı: binlik ayırıcı ".", ondalık ayırıcı "," (ör. "5.975,48" → 5975.48, "50,8481" → 50.8481).
// Rakam dışı bir karakterle başlayan değer ("$3.654,48", "%0,04") ya da boş değer okunmaz.
public static class TurkishNumber
{
    public static bool TryParse(string? text, out decimal value)
    {
        value = 0m;
        if (string.IsNullOrWhiteSpace(text))
            return false;

        var s = text.Trim();
        if (!char.IsAsciiDigit(s[0]))
            return false;

        // Yalnızca rakam, "." ve "," kabul edilir; ondalık ayırıcı en çok bir tane
        foreach (var c in s)
            if (!char.IsAsciiDigit(c) && c != '.' && c != ',')
                return false;
        if (s.Count(c => c == ',') > 1)
            return false;

        var normalized = s.Replace(".", string.Empty).Replace(',', '.');
        return decimal.TryParse(normalized, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out value);
    }
}
