// Girişten sonra açılacak bekleyen deep link. Girişsiz açılan (ya da zorunlu adımı — şifre değişimi,
// yasal onay — olan) kullanıcı için route guard login'e yönlendirir; link kaybolmasın diye
// +native-intent burada saklar, kök layout guard açılınca bu yola gider.
//
// Yalnızca bilinen yollar saklanır (RESUMABLE_PATHS); başka linkler expo-router'ın normal akışındadır.
// Saklanan link TTL sonunda bayatlar: saatler sonra girişte beklenmedik ekran açılmasın.

export const RESUMABLE_PATHS = ['/expenses/voice'] as const;

export const PENDING_LINK_TTL_MS = 10 * 60 * 1000;

let pending: { path: string; at: number } | null = null;

/** "abacasa://expenses/voice?x=1" ya da "/expenses/voice" → "/expenses/voice". */
export function normalizeLinkPath(url: string): string {
  const withoutScheme = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const path = withoutScheme.split(/[?#]/)[0] ?? '';
  return `/${path.replace(/^\/+/, '').replace(/\/+$/, '')}`;
}

/** Gelen link sürdürülebilir bir yolsa saklar; yolu döner (yoksa null). */
export function rememberLink(url: string, now = Date.now()): string | null {
  const path = normalizeLinkPath(url);
  if (!(RESUMABLE_PATHS as readonly string[]).includes(path)) return null;
  pending = { path, at: now };
  return path;
}

/** Bekleyen yolu alır ve siler; bayatsa null. */
export function takePendingLink(now = Date.now()): string | null {
  const current = pending;
  pending = null;
  if (!current || now - current.at > PENDING_LINK_TTL_MS) return null;
  return current.path;
}

/** Hedef ekran açıldı: link zaten karşılandı. */
export function clearPendingLink(path?: string): void {
  if (!path || pending?.path === path) pending = null;
}
