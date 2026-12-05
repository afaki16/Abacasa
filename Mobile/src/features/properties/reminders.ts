// Mülk listesi ve detayındaki hatırlatma rozetleri, güncel işlem ve işlem gövdesi (saf fonksiyonlar).
// Hatırlatmalar yalnızca listede görünür, hiçbir toplama girmez. Pasif mülkler hatırlatma göstermez.
// Pencere, ton ve tarih yardımcıları araçlarla ortaktır (vehicles/reminders).

import type { IconName } from '@/components/ui';
import { dueTone, REMINDER_WINDOW_DAYS, type DueTone } from '@/features/vehicles/reminders';
import type { PropertyObligationType } from '@/lib/domain/enums';
import { daysBetween } from '@/lib/format/period';

import type {
  Property,
  PropertyObligation,
  PropertyObligationFormValues,
  SavePropertyObligationRequest,
} from './types';

export const PROPERTY_OBLIGATION_TYPES: readonly PropertyObligationType[] = [
  'Dask',
  'HomeInsurance',
  'LeaseContract',
  'Other',
];

export const PROPERTY_OBLIGATION_ICONS: Record<PropertyObligationType, IconName> = {
  Dask: 'shield',
  HomeInsurance: 'verified-user',
  LeaseContract: 'description',
  Other: 'receipt-long',
};

/** Diğer giderin geçerliliği yoktur: geçerlilik sonu tarihle aynı gönderilir, hatırlatma/güncel kayıt yok. */
export function hasValidity(type: PropertyObligationType): boolean {
  return type !== 'Other';
}

/** Mülk kartı rozeti (araç kartıyla aynı kurallar). */
export type PropertyBadge =
  | { kind: 'inactive' }
  | { kind: 'none' }
  | { kind: 'due'; type: PropertyObligationType; daysLeft: number; tone: DueTone }
  | { kind: 'next'; type: PropertyObligationType; validUntil: string };

export function propertyBadge(
  property: Pick<Property, 'isActive' | 'current'>,
  today: string,
): PropertyBadge {
  if (!property.isActive) return { kind: 'inactive' };
  const current = property.current.filter((c) => hasValidity(c.type));
  if (current.length === 0) return { kind: 'none' };
  const nearest = [...current].sort((a, b) => a.validUntil.localeCompare(b.validUntil))[0];
  const daysLeft = daysBetween(today, nearest.validUntil);
  if (daysLeft <= REMINDER_WINDOW_DAYS)
    return { kind: 'due', type: nearest.type, daysLeft, tone: dueTone(daysLeft) };
  return { kind: 'next', type: nearest.type, validUntil: nearest.validUntil };
}

/** Her tür için güncel işlem (geçerlilik sonu en geç olan; eşitse tarihi/id'si yeni olan). Diğer gider dahil değil. */
export function currentPropertyObligationIds(obligations: readonly PropertyObligation[]): Set<number> {
  const best = new Map<PropertyObligationType, PropertyObligation>();
  for (const o of obligations) {
    if (!hasValidity(o.type)) continue;
    const prev = best.get(o.type);
    const newer =
      !prev ||
      o.validUntil > prev.validUntil ||
      (o.validUntil === prev.validUntil &&
        (o.date > prev.date || (o.date === prev.date && o.id > prev.id)));
    if (newer) best.set(o.type, o);
  }
  return new Set([...best.values()].map((o) => o.id));
}

/** Güncel işlemin rozeti (pencere içinde ya da geçmişse); değilse null. */
export function propertyObligationDue(
  obligation: Pick<PropertyObligation, 'validUntil'>,
  isCurrent: boolean,
  propertyActive: boolean,
  today: string,
): { daysLeft: number; tone: DueTone } | null {
  if (!isCurrent || !propertyActive) return null;
  const daysLeft = daysBetween(today, obligation.validUntil);
  return daysLeft <= REMINDER_WINDOW_DAYS ? { daysLeft, tone: dueTone(daysLeft) } : null;
}

/** Tür filtresi + tarihe göre yeniden eskiye. */
export function filterPropertyObligations(
  obligations: readonly PropertyObligation[],
  type: PropertyObligationType | null,
): PropertyObligation[] {
  return obligations
    .filter((o) => type === null || o.type === type)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/**
 * Form değerlerini gövdeye çevirir (araç işlemiyle aynı kurallar):
 * - Diğer giderde geçerlilik sonu işlem tarihidir.
 * - Bağlı canlı harcaması olan işlemde createExpense gönderilmez (backend zaten yok sayar).
 * - Kategori ve ödeme aracı yalnızca harcama oluşturulacaksa gönderilir.
 * - Boş tutar ve not gönderilmez.
 */
export function buildPropertyObligationRequest(
  form: PropertyObligationFormValues,
  editing?: Pick<PropertyObligation, 'hasExpense'> | null,
): SavePropertyObligationRequest {
  const createExpense = !editing?.hasExpense && form.createExpense;
  return {
    type: form.type,
    date: form.date,
    validUntil: hasValidity(form.type) ? form.validUntil : form.date,
    amount: form.amount ?? undefined,
    note: form.note?.trim() || undefined,
    createExpense,
    categoryId: createExpense ? (form.categoryId ?? undefined) : undefined,
    paymentMethodId: createExpense ? (form.paymentMethodId ?? undefined) : undefined,
  };
}

/** Harcama / sabit ödeme formunda mülk seçici: Properties.Read varsa ve en az bir mülk ya da mevcut bağ varsa. */
export function showPropertyPicker(
  canRead: boolean,
  propertyCount: number,
  currentPropertyId: number | null | undefined,
): boolean {
  return canRead && (propertyCount > 0 || currentPropertyId != null);
}
