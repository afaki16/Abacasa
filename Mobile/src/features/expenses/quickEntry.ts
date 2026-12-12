// Hızlı giriş yardımcıları: Türkçe tutar ayrıştırma, öneri süzme/sıralama, ipucunun seçimlere uygulanması ve
// "Ayrıntılı form"a taşınan değerler. Saf; testlidir.

import type { Category } from '@/features/categories/types';

import type { ExpenseFormValues } from './form';
import type { ExpenseCategoryHint, ExpenseDescriptionHint, ExpenseEntryHints } from './types';

/** Tutar alanının üst sınırı (decimal(18,2) altında makul bir uzunluk). */
export const QUICK_AMOUNT_MAX_LENGTH = 20;

/** Öneri listesinde en fazla kaç satır. */
export const QUICK_SUGGESTION_LIMIT = 6;

const DIGITS = /^\d+$/;
const GROUPED = /^\d{1,3}(\.\d{3})+$/;

/**
 * Excel'deki gibi yazılan tutar → sayı. Kabul: "1080", "1080,5", "1.080,00", "1.080", "₺710", "12.50"
 * (İngilizce klavyedeki nokta: tek nokta + 1–2 hane ondalık sayılır). Virgül varsa noktalar binlik ayırıcıdır.
 * En fazla 2 ondalık. Geçersiz ya da boşsa null; sıfır geçerli bir sayıdır (pozitiflik ayrıca denetlenir).
 */
export function parseTurkishAmount(text: string): number | null {
  const s = text.replace(/\s/g, '').replace(/^₺/, '').replace(/(tl|₺)$/i, '');
  if (!s) return null;

  let intPart: string;
  let frac = '';
  const comma = s.indexOf(',');
  if (comma !== -1) {
    if (s.indexOf(',', comma + 1) !== -1) return null;
    intPart = s.slice(0, comma);
    frac = s.slice(comma + 1);
    if (!/^\d{0,2}$/.test(frac)) return null;
    if (intPart === '') intPart = '0';
    if (!DIGITS.test(intPart) && !GROUPED.test(intPart)) return null;
  } else if (s.includes('.')) {
    if (/^\d+\.\d{1,2}$/.test(s)) {
      [intPart, frac] = s.split('.');
    } else if (GROUPED.test(s)) {
      intPart = s;
    } else {
      return null;
    }
  } else {
    if (!DIGITS.test(s)) return null;
    intPart = s;
  }

  const value = Number(`${intPart.replace(/\./g, '')}.${frac || '0'}`);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

/**
 * Türkçe büyük/küçük harf duyarsız karşılaştırma anahtarı. "İ/I/ı/i" aynı sayılır (marka adları çoğu zaman
 * İngilizce yazılır: "ikea" ↔ "IKEA"); baştaki/sondaki ve çoklu boşluklar yok sayılır.
 */
export function foldTr(text: string): string {
  return text
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type QuickSuggestion =
  | { kind: 'description'; key: string; label: string; hint: ExpenseDescriptionHint }
  | { kind: 'category'; key: string; label: string; categoryId: number };

/** 0: baştan eşleşir · 1: bir kelimenin başından · 2: içinde geçer · -1: yok. */
function matchRank(folded: string, query: string): number {
  if (!query) return 0;
  if (folded.startsWith(query)) return 0;
  if (folded.includes(` ${query}`)) return 1;
  return folded.includes(query) ? 2 : -1;
}

/**
 * Açıklama alanının önerileri. Boş sorguda en sık açıklamalar. Yazınca: eşleşen açıklamalar (baştan eşleşenler
 * önce, sonra sık kullanılan), ardından adı eşleşen kategoriler (aynı metinde bir açıklama önerisi varsa tekrar
 * edilmez). Açıklama ipuçlarından yalnızca hâlâ var olan kategorilere bağlı olanlar önerilir.
 */
export function suggestEntries(
  query: string,
  hints: ExpenseEntryHints | undefined,
  categories: Pick<Category, 'id' | 'name'>[],
  limit = QUICK_SUGGESTION_LIMIT,
): QuickSuggestion[] {
  const q = foldTr(query);
  const categoryIds = new Set(categories.map((c) => c.id));

  const descriptions = (hints?.descriptions ?? [])
    .filter((h) => h.description.trim() && categoryIds.has(h.categoryId))
    .map((h, index) => ({ h, index, folded: foldTr(h.description) }))
    .map((x) => ({ ...x, rank: matchRank(x.folded, q) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || b.h.count - a.h.count || a.index - b.index);

  const result: QuickSuggestion[] = [];
  const seen = new Set<string>();
  for (const { h, folded } of descriptions) {
    if (result.length >= limit) return result;
    if (seen.has(folded)) continue;
    seen.add(folded);
    result.push({ kind: 'description', key: `d:${folded}`, label: h.description.trim(), hint: h });
  }

  if (!q) return result;

  const matchingCategories = categories
    .map((c, index) => ({ c, index, folded: foldTr(c.name) }))
    .map((x) => ({ ...x, rank: matchRank(x.folded, q) }))
    .filter((x) => x.rank >= 0 && !seen.has(x.folded))
    .sort((a, b) => a.rank - b.rank || a.index - b.index);
  for (const { c } of matchingCategories) {
    if (result.length >= limit) break;
    result.push({ kind: 'category', key: `c:${c.id}`, label: c.name, categoryId: c.id });
  }
  return result;
}

/** Yazılan açıklama bilinen bir açıklamayla birebir (harf duyarsız) aynıysa o ipucu; yoksa null. */
export function findExactDescription(
  text: string,
  hints: ExpenseEntryHints | undefined,
): ExpenseDescriptionHint | null {
  const q = foldTr(text);
  if (!q) return null;
  return hints?.descriptions.find((h) => foldTr(h.description) === q) ?? null;
}

export function findCategoryHint(hints: ExpenseEntryHints | undefined, categoryId: number | null): ExpenseCategoryHint | null {
  if (categoryId === null) return null;
  return hints?.categories.find((h) => h.categoryId === categoryId) ?? null;
}

/** Hızlı girişin seçimleri. ownerPersonId null: hane; propertyId null: mülk yok. */
export interface QuickSelection {
  categoryId: number | null;
  paymentMethodId: number | null;
  ownerPersonId: number | null;
  propertyId: number | null;
}

export interface HintContext {
  /** Seçilebilen (aktif) ödeme araçları; pasif aracı ipucu getirmez. */
  activePaymentMethodIds: number[];
  /** Var olan kişiler; silinmiş kişi gelirse hane kalır. */
  personIds: number[];
  /** Mülk modülü kapalıysa / izin yoksa null: mülk hiç gönderilmez. Açıksa seçilebilen (aktif) mülkler. */
  propertyIds: number[] | null;
  /** false: kullanıcı ödeme aracını elle seçti; ödeme aracı / kişi / mülk değiştirilmez (açık seçim hariç). */
  applyDetails: boolean;
}

/**
 * İpucunu seçimlere uygular: kategori her zaman; ödeme aracı, kişi ve mülk yalnızca applyDetails ise.
 * Pasif/bilinmeyen ödeme aracı mevcut seçimi bozmaz; mülk modülü kapalıysa mülk boş kalır.
 */
export function applyHint(
  current: QuickSelection,
  hint: (ExpenseCategoryHint | ExpenseDescriptionHint) | null,
  ctx: HintContext,
): QuickSelection {
  if (!hint) return current;
  const next: QuickSelection = { ...current, categoryId: hint.categoryId };
  if (!ctx.applyDetails) return next;

  if (ctx.activePaymentMethodIds.includes(hint.paymentMethodId)) next.paymentMethodId = hint.paymentMethodId;
  const owner = hint.ownerPersonId ?? null;
  next.ownerPersonId = owner !== null && ctx.personIds.includes(owner) ? owner : null;
  const property = hint.propertyId ?? null;
  next.propertyId =
    ctx.propertyIds === null ? null : property !== null && ctx.propertyIds.includes(property) ? property : null;
  return next;
}

/** 'YYYY-MM-DD' ± gün (UTC; saat dilimi kayması yok). */
export function shiftIsoDate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** "Ayrıntılı form"a taşınan değerler (route parametreleri; hepsi string). */
export interface QuickFormParams {
  date?: string;
  amount?: string;
  description?: string;
  categoryId?: string;
  paymentMethodId?: string;
  ownerPersonId?: string;
  propertyId?: string;
}

/** Hızlı girişin o anki değerleri → route parametreleri (boşlar atlanır). */
export function quickToFormParams(values: {
  date: string;
  amount: number | null;
  description: string;
  selection: QuickSelection;
}): QuickFormParams {
  const params: QuickFormParams = { date: values.date };
  if (values.amount !== null && values.amount > 0) params.amount = String(values.amount);
  if (values.description.trim()) params.description = values.description.trim();
  const { categoryId, paymentMethodId, ownerPersonId, propertyId } = values.selection;
  if (categoryId !== null) params.categoryId = String(categoryId);
  if (paymentMethodId !== null) params.paymentMethodId = String(paymentMethodId);
  if (ownerPersonId !== null) params.ownerPersonId = String(ownerPersonId);
  if (propertyId !== null) params.propertyId = String(propertyId);
  return params;
}

const toId = (v: unknown): number | null => {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/** Route parametreleri → tam formun başlangıç değerleri. Geçersizler atlanır; tutar AmountField ham biçiminde. */
export function formParamsToValues(params: Record<string, string | string[] | undefined>): Partial<ExpenseFormValues> {
  const one = (k: keyof QuickFormParams) => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const values: Partial<ExpenseFormValues> = {};
  const date = one('date');
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) values.date = date;
  const amount = Number(one('amount'));
  if (Number.isFinite(amount) && amount > 0) values.amount = amount.toFixed(2).replace('.', ',');
  const description = one('description');
  if (description) values.description = description;
  const ids = ['categoryId', 'paymentMethodId', 'ownerPersonId', 'propertyId'] as const;
  for (const k of ids) {
    const id = toId(one(k));
    if (id !== null) values[k] = id;
  }
  return values;
}
