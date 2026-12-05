// Siri (iOS App Intent "Harcama ekle") köprüsü: yerel modül modules/abacasa-siri.
// Intent uygulama JS'i olmadan çalışır; API adresini ve dili buradan UserDefaults'a yazarız.
// Token'lar ayrıca aktarılmaz: Swift tarafı expo-secure-store'un Keychain kayıtlarını okur/yazar.
// Android'de ve Jest'te modül yoktur → no-op.

import { requireOptionalNativeModule } from 'expo';

interface AbacasaSiriModule {
  configure(apiBaseUrl: string, locale: string): void;
}

const native = requireOptionalNativeModule<AbacasaSiriModule>('AbacasaSiri');

/** Uygulama açılınca ve dil değişince çağrılır. */
export function configureSiri(apiBaseUrl: string, locale: string): void {
  try {
    native?.configure(apiBaseUrl, locale);
  } catch (error) {
    if (__DEV__) console.warn('[siri] configure başarısız', error);
  }
}
