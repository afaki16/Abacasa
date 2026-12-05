// Sistemden gelen linkler (deep link, Android ana ekran kısayolu: abacasa://expenses/voice).
// Yol değiştirilmez; yalnızca girişten sonra sürdürülebilsin diye saklanır (bkz. lib/navigation/pendingLink).
// Oturum açıksa expo-router zaten hedef ekrana gider ve ekran bekleyen linki temizler.

import { rememberLink } from '@/lib/navigation/pendingLink';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    rememberLink(path);
  } catch {
    // Link işleme hiçbir zaman açılışı düşürmemeli.
  }
  return path;
}
