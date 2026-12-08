// Hanenin isteğe bağlı modülleri (GET /me → activeTenant.modules; PUT /api/Household/modules).
// Çekirdek (Özet, harcamalar, sabit ödemeler, tanımlar, hane, kurlar) her zaman açıktır. Kapalı modül
// arayüzde hiç görünmez, uçları 403 döner; kayıtları silinmez.

import type { User } from '@/features/auth/types';
import { useAuthStore } from '@/stores/authStore';

/** Tek kaynak: modül anahtarları (ayarlar ekranındaki sıra). donationExtras, donations'ın alt modülüdür. */
export const MODULE_KEYS = [
  'debts',
  'donations',
  'donationExtras',
  'budgets',
  'ledger',
  'vehicles',
  'properties',
  'assets',
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

/** Modüllerin etkin değerleri (sunucu hesaplar: donationExtras yalnızca donations açıkken açık). */
export type HouseholdModules = Record<ModuleKey, boolean>;

/** Modül açık mı? Eksik değer kapalı sayılır; bağış ekleri bağışlar kapalıyken açık sayılmaz. */
export function isModuleEnabled(user: User | null | undefined, key: ModuleKey): boolean {
  const modules = user?.activeTenant?.modules;
  if (!modules) return false;
  if (key === 'donationExtras' && !modules.donations) return false;
  return !!modules[key];
}

/** Tüm modüllerin etkin değerleri. */
export function getModules(user: User | null | undefined): HouseholdModules {
  return Object.fromEntries(MODULE_KEYS.map((k) => [k, isModuleEnabled(user, k)])) as HouseholdModules;
}

/** Aktif hanede modül açık mı (zustand seçicisi boolean döner; gereksiz render yok). */
export function useModule(key: ModuleKey): boolean {
  return useAuthStore((s) => isModuleEnabled(s.user, key));
}

/** Aktif hanenin tüm modülleri. Seçici kullanıcıyı döndürür, nesne render'da üretilir. */
export function useModules(): HouseholdModules {
  const user = useAuthStore((s) => s.user);
  return getModules(user);
}
