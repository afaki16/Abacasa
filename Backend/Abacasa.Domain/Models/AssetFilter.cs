using Abacasa.Domain.Common.Enums;

namespace Abacasa.Domain.Models;

/// Mal varlığı listesi için filtre. OwnerPersonId = 0 yalnızca hanenin ortak varlıkları (sahibi boş).
/// SearchTerm ad ve not içinde arar.
public class AssetFilter
{
    public int? OwnerPersonId { get; set; }
    public AssetKind? Kind { get; set; }
    public string? SearchTerm { get; set; }
}
