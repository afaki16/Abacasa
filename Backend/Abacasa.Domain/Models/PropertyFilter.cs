namespace Abacasa.Domain.Models;

/// Mülk listesi için filtre. SearchTerm ad ve adres içinde arar.
public class PropertyFilter
{
    public bool? IsActive { get; set; }
    public string? SearchTerm { get; set; }
}
