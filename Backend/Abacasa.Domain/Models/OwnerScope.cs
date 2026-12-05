namespace Abacasa.Domain.Models;

/// Yıllık tabloda kişi kırılımı. PersonId null ise kişiye bağlı olmayan (ortak) kayıtlar.
/// Kapsam verilmezse (null) hanenin bütün kayıtları alınır.
public sealed record OwnerScope(int? PersonId);
