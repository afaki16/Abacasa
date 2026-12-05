using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace Abacasa.Application.Features.Expenses.Common;

// Sesli harcama cümlesinin kurallı çözümlemesi (yapay zekâ ve dış servis yok; saf ve test edilebilir).
// Girdi: cümle, bugün (İstanbul), hanenin kategorileri ve aktif ödeme araçları. Kayıt oluşturmaz.
// Sıra: tarih → tutar → ödeme aracı (tam ad) → kategori → ödeme aracı (ilk kelime) → açıklama.
public static class VoiceExpenseParser
{
    public readonly record struct NamedItem(int Id, string Name);

    public sealed record ParseResult(
        DateOnly Date,
        bool DateSpoken,
        decimal? Amount,
        int? CategoryId,
        string? CategoryName,
        int? PaymentMethodId,
        string? PaymentMethodName,
        string? Description,
        IReadOnlyList<string> Missing);

    public const string MissingAmount = "amount";
    public const string MissingCategory = "category";
    public const string MissingPaymentMethod = "paymentMethod";

    private const int MaxSuffixLength = 4;
    // Ek kabulü için kelime kökünün en kısa uzunluğu ("su" → "sucuk" eşleşmesin)
    private const int MinStemLengthForSuffix = 3;
    private const int MaxDescriptionLength = 200;

    private sealed class Token
    {
        public required string Original { get; init; }
        public required string Key { get; init; }   // Türkçe küçük harf + ASCII'ye katlanmış
        public bool Used { get; set; }
    }

    // Ay adları (katlanmış), 1'den başlayarak
    private static readonly string[] Months =
    {
        "ocak", "subat", "mart", "nisan", "mayis", "haziran",
        "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"
    };

    // Gün adları (katlanmış); uzun ad önce denenir ("cumartesi" > "cuma", "pazartesi" > "pazar")
    private static readonly (string Name, DayOfWeek Day)[] DayNames =
    {
        ("cumartesi", DayOfWeek.Saturday), ("pazartesi", DayOfWeek.Monday), ("persembe", DayOfWeek.Thursday),
        ("carsamba", DayOfWeek.Wednesday), ("pazar", DayOfWeek.Sunday), ("cuma", DayOfWeek.Friday),
        ("sali", DayOfWeek.Tuesday)
    };

    // Gün adından sonra kabul edilen ekler ("pazartesiye", "cumaya", "salida")
    private static readonly HashSet<string> DayNameSuffixes = new(StringComparer.Ordinal)
    {
        "", "a", "e", "ya", "ye", "da", "de", "ta", "te", "ki", "yi", "i", "u", "nin", "nun"
    };

    // "26 sında", "26 sına" gibi ayrı yazılmış gün ekleri
    private static readonly HashSet<string> DaySuffixTokens = new(StringComparer.Ordinal)
    {
        "si", "sina", "sinda", "sine", "sinde", "sini", "sinin",
        "i", "ina", "inda", "ine", "inde", "u", "una", "unda", "une", "unde",
        "na", "nda", "ne", "nde", "a", "e", "da", "de", "ta", "te", "ya", "ye"
    };

    // Yazıyla sayılar (katlanmış)
    private static readonly Dictionary<string, int> NumberWords = new(StringComparer.Ordinal)
    {
        ["sifir"] = 0, ["bir"] = 1, ["iki"] = 2, ["uc"] = 3, ["dort"] = 4, ["bes"] = 5,
        ["alti"] = 6, ["yedi"] = 7, ["sekiz"] = 8, ["dokuz"] = 9, ["on"] = 10, ["yirmi"] = 20,
        ["otuz"] = 30, ["kirk"] = 40, ["elli"] = 50, ["altmis"] = 60, ["yetmis"] = 70,
        ["seksen"] = 80, ["doksan"] = 90, ["yuz"] = 100, ["bin"] = 1000, ["milyon"] = 1_000_000
    };

    // Açıklamaya girmeyen dolgu kelimeleri (katlanmış)
    private static readonly HashSet<string> Fillers = new(StringComparer.Ordinal)
    {
        "harcama", "harcamasi", "harcamasini", "harcamayi", "harcamam", "harcamami", "harca", "harcadim",
        "ekle", "ekler", "eklesene", "ekleyin", "ekleyebilir", "misin", "musun", "kaydet", "kaydeder", "gir", "yaz",
        "lik", "luk", "tl", "lira", "ile", "ve", "icin", "bir", "abacasa",
        "da", "de", "ta", "te", "ya", "ye", "a", "e", "la", "le", "yla", "yle",
        "kart", "kartla", "karti", "kartiyla", "kartimla", "kartimdan", "kartindan", "kredi",
        "odedim", "odeme", "odemesi", "yaptim", "aldim", "verdim",
        "tarihine", "tarihinde", "tarihli", "tarih", "olarak", "lutfen", "gider", "gideri"
    };

    private static readonly Regex DigitNumber = new(@"^\d+([.,]\d+)*$", RegexOptions.Compiled);
    private static readonly Regex NumericDateWithYear = new(@"^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})$", RegexOptions.Compiled);
    private static readonly Regex NumericDateSlash = new(@"^(\d{1,2})/(\d{1,2})$", RegexOptions.Compiled);
    // Yılsız noktalı tarihte ay iki hanedir ("26.11"); "12.5" tutar sayılır
    private static readonly Regex NumericDateDot = new(@"^(\d{1,2})\.(\d{2})$", RegexOptions.Compiled);
    private static readonly Regex NumberWithLetters = new(@"^(\d+(?:[.,]\d+)*)(\p{L}+)$", RegexOptions.Compiled);

    public static ParseResult Parse(
        string? text,
        DateOnly today,
        IEnumerable<NamedItem> categories,
        IEnumerable<NamedItem> paymentMethods)
    {
        var tokens = Tokenize(text ?? string.Empty);
        var categoryNames = categories.Select(c => (Item: c, Words: NameWords(c.Name))).Where(c => c.Words.Length > 0).ToList();
        var methodNames = paymentMethods.Select(p => (Item: p, Words: NameWords(p.Name))).Where(p => p.Words.Length > 0).ToList();

        var (date, dateSpoken) = ParseDate(tokens, today, categoryNames.Select(c => c.Words).ToList());
        var amount = ParseAmount(tokens);

        // Ödeme aracı: önce tam ad (en uzun kazanır)
        var method = MatchLongest(tokens, methodNames);

        var category = MatchLongest(tokens, categoryNames);

        // Tam ad yoksa adın ilk kelimesi; o kelime yalnızca o araçta geçmeli ("maximum" iki araçta → eşleşmez)
        if (method == null)
        {
            var firstWordCandidates = methodNames
                .Where(m => !methodNames.Any(o => o.Item.Id != m.Item.Id && o.Words.Contains(m.Words[0])))
                .Select(m => (m.Item, Words: new[] { m.Words[0] }))
                .ToList();
            method = MatchLongest(tokens, firstWordCandidates);
        }

        var description = BuildDescription(tokens);

        var missing = new List<string>();
        if (amount == null) missing.Add(MissingAmount);
        if (category == null) missing.Add(MissingCategory);
        if (method == null) missing.Add(MissingPaymentMethod);

        return new ParseResult(
            date, dateSpoken, amount,
            category?.Id, category?.Name,
            method?.Id, method?.Name,
            description, missing);
    }

    // ---------- Normalleştirme ----------

    // Türkçe küçük harf (kültürden bağımsız: I → ı, İ → i)
    private static string LowerTr(string s)
    {
        var sb = new StringBuilder(s.Length);
        foreach (var ch in s)
            sb.Append(ch switch
            {
                'I' => 'ı',
                'İ' => 'i',
                _ => char.ToLowerInvariant(ch)
            });
        return sb.ToString();
    }

    // Türkçe harfleri ASCII'ye katlar ("kasım" ve "kasim" aynı anahtar olur)
    private static string Fold(string lower)
    {
        var sb = new StringBuilder(lower.Length);
        foreach (var ch in lower)
            sb.Append(ch switch
            {
                'ı' => 'i', 'ş' => 's', 'ğ' => 'g', 'ü' => 'u', 'ö' => 'o', 'ç' => 'c',
                'â' => 'a', 'î' => 'i', 'û' => 'u',
                _ => ch
            });
        // "İ".ToLower bazı ortamlarda "i" + birleşik nokta (U+0307) üretir; nokta atılır
        return sb.ToString().Replace("̇", string.Empty);
    }

    private static string Key(string s) => Fold(LowerTr(s));

    private static bool IsApostrophe(char ch) => ch is '\'' or '’' or '‘' or '`' or '´' or 'ʼ';

    // Cümleyi kelimelere ayırır: kesme işaretinden sonraki ek atılır ("kasım'a" → "kasım", "Migros'tan" → "Migros"),
    // noktalama temizlenir (rakamlar arasındaki . , / korunur), "₺" ayrı kelime olur, "1500tl" → "1500" + "tl",
    // "26sına" → "26"
    private static List<Token> Tokenize(string text)
    {
        var tokens = new List<Token>();
        foreach (var chunk in text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
        {
            var apostrophe = chunk.IndexOfAny(new[] { '\'', '’', '‘', '`', '´', 'ʼ' });
            var basePart = apostrophe >= 0 ? chunk[..apostrophe] : chunk;

            // Noktalama → boşluk; rakamlar arasındaki ayraçlar korunur
            var sb = new StringBuilder(basePart.Length);
            for (var i = 0; i < basePart.Length; i++)
            {
                var ch = basePart[i];
                if (char.IsLetterOrDigit(ch))
                    sb.Append(ch);
                else if (ch == '₺')
                    sb.Append(" ₺ ");
                else if ((ch is '.' or ',' or '/') && i > 0 && i < basePart.Length - 1
                         && char.IsDigit(basePart[i - 1]) && char.IsDigit(basePart[i + 1]))
                    sb.Append(ch);
                else if (!IsApostrophe(ch))
                    sb.Append(' ');
            }

            foreach (var part in sb.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries))
            {
                var m = NumberWithLetters.Match(part);
                if (m.Success)
                {
                    tokens.Add(new Token { Original = m.Groups[1].Value, Key = m.Groups[1].Value });
                    // Bitişik para birimi ayrı kelime olur; diğer ekler atılır
                    var letters = Key(m.Groups[2].Value);
                    if (IsCurrencyKey(letters))
                        tokens.Add(new Token { Original = m.Groups[2].Value, Key = letters });
                    continue;
                }
                tokens.Add(new Token { Original = part, Key = Key(part) });
            }
        }
        return tokens;
    }

    // Ad kelimeleri (cümleyle aynı normalleştirme)
    private static string[] NameWords(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return Array.Empty<string>();
        return Tokenize(name).Select(t => t.Key).ToArray();
    }

    // Kelime köke en çok 4 harf ek almış mı ("benzine", "markete", "maximumla"); ünsüz yumuşaması da kabul
    // ("mutfak" → "mutfağa")
    private static bool MatchesWithSuffix(string word, string stem)
    {
        if (word == stem)
            return true;
        if (stem.Length < MinStemLengthForSuffix || word.Length > stem.Length + MaxSuffixLength)
            return false;
        if (word.StartsWith(stem, StringComparison.Ordinal))
            return true;

        // Ünsüz yumuşaması: p→b, t→d, k→g (ç→c katlamada zaten aynı); ek ünlüyle başlar
        var last = stem[^1];
        var soft = last switch { 'p' => 'b', 't' => 'd', 'k' => 'g', _ => '\0' };
        if (soft == '\0' || word.Length <= stem.Length)
            return false;
        var softened = stem[..^1] + soft;
        return word.StartsWith(softened, StringComparison.Ordinal) && IsVowel(word[stem.Length]);
    }

    private static bool IsVowel(char ch) => ch is 'a' or 'e' or 'i' or 'o' or 'u';

    // ---------- Tarih ----------

    private static (DateOnly Date, bool Spoken) ParseDate(List<Token> tokens, DateOnly today, List<string[]> categoryWords)
    {
        for (var i = 0; i < tokens.Count; i++)
        {
            var key = tokens[i].Key;

            // Sayısal tarih: 26.11.2026, 26/11/2026, 26/11, 26.11 (sonrasında para birimi varsa tutardır)
            var numeric = TryNumericDate(key, out var nd, out var nm, out var ny);
            if (numeric && !IsCurrencyAt(tokens, i + 1))
            {
                tokens[i].Used = true;
                return Resolve(nd, nm, ny, today);
            }

            // Gün + ay adı (+ yıl): "26 kasım 2026", "26'sına kasım'a", "26 sında kasımda"
            if (IsPlainInteger(key, out var day) && day is >= 1 and <= 31)
            {
                var j = i + 1;
                if (j < tokens.Count && DaySuffixTokens.Contains(tokens[j].Key))
                    j++;
                var month = j < tokens.Count ? MonthOf(tokens[j].Key) : 0;
                if (month > 0)
                {
                    for (var k = i; k <= j; k++)
                        tokens[k].Used = true;

                    int? year = null;
                    if (j + 1 < tokens.Count && IsPlainInteger(tokens[j + 1].Key, out var y)
                        && tokens[j + 1].Key.Length == 4 && y is >= 1900 and <= 2100)
                    {
                        year = y;
                        tokens[j + 1].Used = true;
                    }
                    return Resolve(day, month, year, today);
                }
            }

            switch (key)
            {
                case "bugun" or "bugunku":
                    tokens[i].Used = true;
                    return (today, true);
                case "dun" or "dunku":
                    tokens[i].Used = true;
                    return (today.AddDays(-1), true);
                case "onceki" or "evvelsi" or "evvelki" when i + 1 < tokens.Count && tokens[i + 1].Key == "gun":
                    tokens[i].Used = tokens[i + 1].Used = true;
                    return (today.AddDays(-2), true);
            }

            // Gün adı: bugün ya da en yakın geçmiş o gün ("geçen pazartesi" aynı); kategori adıysa gün sayılmaz
            var dayOfWeek = DayOf(key);
            if (dayOfWeek.HasValue && !categoryWords.Any(w => w.Length == 1 && MatchesWithSuffix(key, w[0])))
            {
                tokens[i].Used = true;
                if (i > 0 && tokens[i - 1].Key == "gecen")
                    tokens[i - 1].Used = true;
                if (i + 1 < tokens.Count && tokens[i + 1].Key is "gunu" or "gun")
                    tokens[i + 1].Used = true;
                var back = ((int)today.DayOfWeek - (int)dayOfWeek.Value + 7) % 7;
                return (today.AddDays(-back), true);
            }
        }

        return (today, false);
    }

    // Yıl yoksa bu yıl; bu yıl bugünden ileride kalıyorsa geçen yıl. Geçersiz tarih (31 şubat) yok sayılır.
    private static (DateOnly Date, bool Spoken) Resolve(int day, int month, int? year, DateOnly today)
    {
        var y = year ?? today.Year;
        if (!IsValidDate(y, month, day))
            return (today, false);

        var date = new DateOnly(y, month, day);
        if (year == null && date > today)
        {
            if (!IsValidDate(y - 1, month, day))
                return (today, false);
            date = new DateOnly(y - 1, month, day);
        }
        return (date, true);
    }

    private static bool IsValidDate(int year, int month, int day) =>
        year is >= 1 and <= 9999 && month is >= 1 and <= 12 && day >= 1 && day <= DateTime.DaysInMonth(year, month);

    private static bool TryNumericDate(string key, out int day, out int month, out int? year)
    {
        day = month = 0;
        year = null;

        var m = NumericDateWithYear.Match(key);
        if (m.Success)
        {
            var y = int.Parse(m.Groups[3].Value, CultureInfo.InvariantCulture);
            year = m.Groups[3].Value.Length == 2 ? 2000 + y : y;
        }
        else
        {
            m = NumericDateSlash.Match(key);
            if (!m.Success)
                m = NumericDateDot.Match(key);
            if (!m.Success)
                return false;
        }

        day = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
        month = int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture);
        // Tarih biçimi: gün 1–31, ay 1–12 (31.02 gibi geçersiz gün Resolve'da yok sayılır)
        return day is >= 1 and <= 31 && month is >= 1 and <= 12;
    }

    private static int MonthOf(string key)
    {
        for (var i = 0; i < Months.Length; i++)
            if (MatchesWithSuffix(key, Months[i]))
                return i + 1;
        return 0;
    }

    private static DayOfWeek? DayOf(string key)
    {
        foreach (var (name, day) in DayNames)
            if (key.StartsWith(name, StringComparison.Ordinal) && DayNameSuffixes.Contains(key[name.Length..]))
                return day;
        return null;
    }

    private static bool IsPlainInteger(string key, out int value)
    {
        value = 0;
        return key.Length is > 0 and <= 9 && key.All(char.IsAsciiDigit)
               && int.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out value);
    }

    // ---------- Tutar ----------

    private static bool IsCurrencyKey(string key) =>
        key == "₺"
        || (key.StartsWith("tl", StringComparison.Ordinal) && key.Length <= 2 + MaxSuffixLength)
        || (key.StartsWith("lira", StringComparison.Ordinal) && key.Length <= 4 + MaxSuffixLength);

    // i konumunda para birimi var mı ("tl", "lira", "liralık", "₺", "türk lirası")
    private static bool IsCurrencyAt(List<Token> tokens, int i)
    {
        if (i >= tokens.Count)
            return false;
        if (IsCurrencyKey(tokens[i].Key))
            return true;
        return tokens[i].Key == "turk" && i + 1 < tokens.Count
               && tokens[i + 1].Key.StartsWith("lira", StringComparison.Ordinal);
    }

    // Para birimi kelimelerini kullanılmış işaretler ("türk lirası" iki kelime)
    private static void MarkCurrency(List<Token> tokens, int i)
    {
        if (i < 0 || i >= tokens.Count)
            return;
        tokens[i].Used = true;
        if (tokens[i].Key == "turk" && i + 1 < tokens.Count)
            tokens[i + 1].Used = true;
    }

    // Önce para birimiyle biten (ya da "₺" ile başlayan) sayı; yoksa tarihe ait olmayan ilk sayı.
    // Sıfır ya da negatif → null.
    private static decimal? ParseAmount(List<Token> tokens)
    {
        var numbers = new List<(int Start, int Length, decimal Value)>();
        for (var i = 0; i < tokens.Count; i++)
        {
            if (tokens[i].Used)
                continue;
            var span = TryNumberAt(tokens, i);
            if (span == null)
                continue;
            numbers.Add((i, span.Value.Length, span.Value.Value));
            i += span.Value.Length - 1;
        }

        if (numbers.Count == 0)
            return null;

        (int Start, int Length, decimal Value)? chosen = null;
        foreach (var n in numbers)
        {
            var after = n.Start + n.Length;
            if (IsCurrencyAt(tokens, after))
            {
                chosen = n;
                MarkCurrency(tokens, after);
                break;
            }
            if (n.Start > 0 && tokens[n.Start - 1].Key == "₺")
            {
                chosen = n;
                tokens[n.Start - 1].Used = true;
                break;
            }
        }
        chosen ??= numbers[0];

        for (var k = chosen.Value.Start; k < chosen.Value.Start + chosen.Value.Length; k++)
            tokens[k].Used = true;

        var value = Math.Round(chosen.Value.Value, 2, MidpointRounding.AwayFromZero);
        return value > 0 ? value : null;
    }

    // i konumundan başlayan sayı: rakamla ("1.500,50", "2 bin") ya da yazıyla ("bin beş yüz elli")
    private static (decimal Value, int Length)? TryNumberAt(List<Token> tokens, int i)
    {
        var key = tokens[i].Key;
        if (TryParseDigits(key, out var digits))
        {
            // "2 bin", "3 bin 500" gibi rakam + çarpan (tam sayı rakamla)
            if (IsPlainInteger(key, out _) && i + 1 < tokens.Count && !tokens[i + 1].Used
                && tokens[i + 1].Key is "bin" or "milyon")
            {
                var multiplier = tokens[i + 1].Key == "bin" ? 1000m : 1_000_000m;
                var length = 2;
                var rest = 0m;
                if (i + 2 < tokens.Count && !tokens[i + 2].Used)
                {
                    if (IsPlainInteger(tokens[i + 2].Key, out var restInt) && restInt < multiplier)
                    {
                        rest = restInt;
                        length = 3;
                    }
                    else if (TryWordNumberAt(tokens, i + 2) is { } restWords && restWords.Value < multiplier)
                    {
                        rest = restWords.Value;
                        length = 2 + restWords.Length;
                    }
                }
                return (digits * multiplier + rest, length);
            }
            return (digits, 1);
        }

        return TryWordNumberAt(tokens, i);
    }

    // Rakamla sayı (Türkçe varsayım: nokta binlik, virgül ondalık; tek nokta + 3 hane binlik, değilse ondalık).
    // "1,500.50" desteklenmez.
    private static bool TryParseDigits(string key, out decimal value)
    {
        value = 0;
        if (!DigitNumber.IsMatch(key))
            return false;

        string normalized;
        if (Regex.IsMatch(key, @"^\d+$"))
            normalized = key;
        else if (Regex.IsMatch(key, @"^\d{1,3}(\.\d{3})+(,\d+)?$"))
            normalized = key.Replace(".", string.Empty).Replace(',', '.');   // 1.500 / 1.500,50 / 1.000.000
        else if (Regex.IsMatch(key, @"^\d+,\d+$"))
            normalized = key.Replace(',', '.');                               // 1500,5 / 845,50
        else if (Regex.IsMatch(key, @"^\d+\.\d+$"))
            normalized = key;                                                 // 12.5 (tek nokta, 3 hane değil)
        else
            return false;

        return decimal.TryParse(normalized, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out value);
    }

    // Yazıyla sayı (sıfır–milyon): ardışık sayı kelimeleri; bitişik yazım da kabul ("binbeşyüz", "beşyüzlük").
    // Tek başına "bir" sayı sayılmaz (dolgu kelimesi).
    private static (decimal Value, int Length)? TryWordNumberAt(List<Token> tokens, int i)
    {
        var parts = new List<string>();
        var length = 0;
        for (var j = i; j < tokens.Count && !tokens[j].Used; j++)
        {
            var split = SplitNumberWords(tokens[j].Key, out var hasSuffix);
            if (split == null)
                break;
            parts.AddRange(split);
            length++;
            if (hasSuffix)
                break;   // "yüzlük" sayının sonudur
        }

        if (length == 0 || (parts.Count == 1 && parts[0] == "bir"))
            return null;

        decimal total = 0, current = 0;
        foreach (var p in parts)
        {
            var v = NumberWords[p];
            switch (v)
            {
                case 100:
                    current = (current == 0 ? 1 : current) * 100;
                    break;
                case 1000:
                case 1_000_000:
                    total += (current == 0 ? 1 : current) * v;
                    current = 0;
                    break;
                default:
                    current += v;
                    break;
            }
        }
        return (total + current, length);
    }

    // Kelimeyi sayı kelimelerine böler ("binbesyuz" → bin, bes, yuz); sonda "lik"/"luk" eki olabilir
    private static List<string>? SplitNumberWords(string key, out bool hasSuffix)
    {
        hasSuffix = false;
        var result = Split(key);
        if (result != null)
            return result;

        foreach (var suffix in new[] { "lik", "luk" })
            if (key.Length > suffix.Length && key.EndsWith(suffix, StringComparison.Ordinal)
                && Split(key[..^suffix.Length]) is { } withSuffix)
            {
                hasSuffix = true;
                return withSuffix;
            }
        return null;

        static List<string>? Split(string s)
        {
            if (s.Length == 0)
                return new List<string>();
            foreach (var word in NumberWords.Keys.OrderByDescending(w => w.Length))
                if (s.StartsWith(word, StringComparison.Ordinal) && Split(s[word.Length..]) is { } rest)
                {
                    rest.Insert(0, word);
                    return rest;
                }
            return null;
        }
    }

    // ---------- Kategori ve ödeme aracı ----------

    // Kullanılmamış ardışık kelimelerde adı arar; birden çok aday varsa en uzun ad, eşitse ilk geçen kazanır
    private static NamedItem? MatchLongest(List<Token> tokens, IEnumerable<(NamedItem Item, string[] Words)> candidates)
    {
        (NamedItem Item, int Start, int Length, int NameLength)? best = null;
        foreach (var (item, words) in candidates)
        {
            var nameLength = string.Join(' ', words).Length;
            for (var i = 0; i + words.Length <= tokens.Count; i++)
            {
                if (!MatchesAt(tokens, i, words))
                    continue;
                if (best == null || nameLength > best.Value.NameLength
                    || (nameLength == best.Value.NameLength && i < best.Value.Start))
                    best = (item, i, words.Length, nameLength);
                break;
            }
        }

        if (best == null)
            return null;
        for (var k = best.Value.Start; k < best.Value.Start + best.Value.Length; k++)
            tokens[k].Used = true;
        return best.Value.Item;
    }

    // Çok kelimeli adda baştaki kelimeler aynen, son kelime ek alabilir ("kişisel bakıma", "mor maximumla")
    private static bool MatchesAt(List<Token> tokens, int i, string[] words)
    {
        for (var w = 0; w < words.Length; w++)
        {
            var token = tokens[i + w];
            if (token.Used)
                return false;
            var ok = w == words.Length - 1 ? MatchesWithSuffix(token.Key, words[w]) : token.Key == words[w];
            if (!ok)
                return false;
        }
        return true;
    }

    // ---------- Açıklama ----------

    // Kullanılmamış ve dolgu olmayan kelimeler; ilk harf büyük, en çok 200 karakter; boşsa null
    private static string? BuildDescription(List<Token> tokens)
    {
        var words = tokens
            .Where(t => !t.Used && !Fillers.Contains(t.Key) && t.Key != "₺")
            .Select(t => t.Original)
            .ToList();
        if (words.Count == 0)
            return null;

        var text = string.Join(' ', words);
        var first = text[0] switch
        {
            'i' => "İ",
            'ı' => "I",
            var c => char.ToUpperInvariant(c).ToString()
        };
        text = first + text[1..];
        if (text.Length > MaxDescriptionLength)
            text = text[..MaxDescriptionLength].TrimEnd();
        return text;
    }
}
