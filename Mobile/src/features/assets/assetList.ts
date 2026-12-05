// Mal varlığı listesinin saf yardımcıları: miktar biçimi, sahibe göre gruplama, kişi çipleri.

import { enumLabel } from '@/lib/domain/enums';
import { formatAmount, formatMoney, formatNumber } from '@/lib/format/money';
import { t } from '@/lib/i18n';

import type { Asset, AssetSummary } from './types';

/** Miktar en fazla 4 ondalıkla, sondaki sıfırlar atılarak: 1500 → "1.500", 36.5 → "36,5". */
export function formatQuantity(value: number): string {
  const text = formatNumber(value, 4);
  return text.replace(/,?0+$/, '');
}

/** Birim fiyat (decimal(18,4)): 2 ondalığa sığıyorsa para biçimi, değilse 4 ondalık: "₺3.150,00", "₺38,1250". */
export function formatUnitPrice(value: number): string {
  if (Math.abs(value * 100 - Math.round(value * 100)) < 1e-6) return formatMoney(value);
  return `${value < 0 ? '-' : ''}₺${formatNumber(Math.abs(value), 4)}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO an → cihaz saatinde "gg.aa.yyyy ss:dd" (otomatik fiyatın güncellenme saati); boş/geçersizse "". */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Miktar + birim / para birimi: "1.500 USD", "3 çeyrek", "36,5 gr", "2 adet". */
export function assetQuantityText(
  a: Pick<Asset, 'valuation' | 'currency' | 'quantity' | 'unit'>,
): string {
  if (a.valuation === 'Currency' && a.currency) {
    if (a.currency === 'QuarterGold') return formatAmount(a.quantity, 'QuarterGold');
    return `${formatQuantity(a.quantity)} ${t(`ui.currency.short.${a.currency}`)}`;
  }
  const unit = a.unit ? enumLabel('assetUnit', a.unit) : '';
  return unit ? `${formatQuantity(a.quantity)} ${unit}` : formatQuantity(a.quantity);
}

/** Sahip adı; boşsa "Hane ortak". */
export function ownerLabel(name: string | null | undefined): string {
  return name ?? t('assets.household');
}

/** Özetteki kişi satırının / kalemin filtre değeri (hane ortak = 0, backend ownerPersonId=0). */
export const ownerFilterValue = (personId: number | null): number => personId ?? 0;

export type AssetListRow =
  | { type: 'header'; key: string; name: string }
  | { type: 'asset'; key: string; asset: Asset; first: boolean; last: boolean };

/**
 * Sanal liste satırları: her sahip için başlık + kalemler. Sahipler ilk görüldükleri sırada (backend sahip adına
 * göre sıralar); hane ortak her zaman en sonda.
 */
export function assetListRows(items: Asset[]): AssetListRow[] {
  const groups = new Map<number, { name: string; assets: Asset[] }>();
  for (const asset of items) {
    const key = ownerFilterValue(asset.ownerPersonId);
    const group = groups.get(key) ?? { name: ownerLabel(asset.ownerName), assets: [] };
    group.assets.push(asset);
    groups.set(key, group);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => Number(a === 0) - Number(b === 0));
  return ordered.flatMap(([key, g]) => [
    { type: 'header' as const, key: `h-${key}`, name: g.name },
    ...g.assets.map((asset, i) => ({
      type: 'asset' as const,
      key: `a-${asset.id}`,
      asset,
      first: i === 0,
      last: i === g.assets.length - 1,
    })),
  ]);
}

export interface OwnerChip {
  value: number;
  label: string;
  totalInTry: number;
  count: number;
  missingValueCount: number;
}

/** Kişi çipleri: özetteki kişiler (sırası korunur), hane ortak en sonda. */
export function ownerChips(summary: Pick<AssetSummary, 'byPerson'> | undefined): OwnerChip[] {
  const rows = summary?.byPerson ?? [];
  return [
    ...rows.filter((p) => p.personId !== null),
    ...rows.filter((p) => p.personId === null),
  ].map((p) => ({
    value: ownerFilterValue(p.personId),
    label: ownerLabel(p.name),
    totalInTry: p.totalInTry,
    count: p.count,
    missingValueCount: p.missingValueCount,
  }));
}
