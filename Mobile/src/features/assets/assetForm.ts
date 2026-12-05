// Mal varlığı ve fiyat formlarının saf kuralları: şema, kayıttan form değerleri, form değerlerinden gövde.

import { z } from 'zod';

import { toNullable, vmsg } from '@/features/auth/validation';
import { parseRateInput, sanitizeRateInput } from '@/features/exchangeRates/current';
import { AssetKind, AssetUnit, AssetValuation, Currency } from '@/lib/domain/enums';
import { parseAmountInput } from '@/lib/format/amountInput';

import type {
  Asset,
  AssetPrice,
  MarketPriceSource,
  SaveAssetPriceRequest,
  SaveAssetRequest,
} from './types';

/** Miktar ve birim fiyat girişi: en fazla 4 ondalık (decimal(18,4)). */
export const sanitizeDecimalInput = sanitizeRateInput;
export const parseDecimalInput = parseRateInput;

/** Sayı → giriş metni (4 ondalığa kadar, sondaki sıfırlar atılır): 36.5 → "36,5". */
export function decimalToInput(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  return String(Number(value.toFixed(4))).replace('.', ',');
}

export const assetFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'validation.required')
      .max(100, vmsg('validation.maxLength', { max: 100 })),
    kind: z.nativeEnum(AssetKind),
    ownerPersonId: z.number().nullable(),
    valuation: z.nativeEnum(AssetValuation),
    currency: z.nativeEnum(Currency),
    assetPriceId: z.number().nullable(),
    /** Ham miktar ("36,5"). */
    quantity: z.string(),
    unit: z.nativeEnum(AssetUnit),
    /** Elle değer (TL, ham giriş "1234,5"); boş = bilinmiyor. */
    manualValue: z.string(),
    note: z.string().max(200, vmsg('validation.maxLength', { max: 200 })),
  })
  .superRefine((v, ctx) => {
    const quantity = parseDecimalInput(v.quantity);
    if (quantity === null) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'validation.required' });
    } else if (quantity <= 0) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'validation.positive' });
    } else if (
      v.valuation === 'Currency' &&
      v.currency === 'QuarterGold' &&
      !Number.isInteger(quantity)
    ) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'validation.wholeNumber' });
    }
    if (v.valuation === 'Price' && v.assetPriceId === null) {
      ctx.addIssue({ code: 'custom', path: ['assetPriceId'], message: 'validation.required' });
    }
  });

export type AssetFormValues = z.infer<typeof assetFormSchema>;

export function assetToForm(a?: Asset): AssetFormValues {
  return {
    name: a?.name ?? '',
    kind: a?.kind ?? AssetKind.Cash,
    ownerPersonId: a?.ownerPersonId ?? null,
    valuation: a?.valuation ?? AssetValuation.Currency,
    currency: a?.currency ?? Currency.USD,
    assetPriceId: a?.assetPriceId ?? null,
    quantity: decimalToInput(a?.quantity),
    unit: (a?.valuation === 'Manual' ? a.unit : null) ?? AssetUnit.Gram,
    manualValue:
      a?.manualValue === null || a?.manualValue === undefined
        ? ''
        : a.manualValue.toFixed(2).replace('.', ','),
    note: a?.note ?? '',
  };
}

/** Gövde: valuation'a ait olmayan alanlar null (backend de null'lar). */
export function assetFormToRequest(v: AssetFormValues): SaveAssetRequest {
  return {
    name: v.name.trim(),
    kind: v.kind,
    ownerPersonId: v.ownerPersonId,
    valuation: v.valuation,
    currency: v.valuation === 'Currency' ? v.currency : null,
    assetPriceId: v.valuation === 'Price' ? v.assetPriceId : null,
    quantity: parseDecimalInput(v.quantity) ?? 0,
    unit: v.valuation === 'Manual' ? v.unit : null,
    manualValue: v.valuation === 'Manual' ? parseAmountInput(v.manualValue) : null,
    note: toNullable(v.note),
  };
}

/** Fiyat kaynağı: otomatik (piyasa, alış fiyatı) ya da elle. */
export type AssetPriceMode = 'auto' | 'manual';

export interface AssetPriceFormValues {
  mode: AssetPriceMode;
  /** Otomatikte seçilen piyasa kaynağı anahtarı. */
  marketSource: string | null;
  name: string;
  unit: AssetUnit;
  /** Ham birim fiyat ("2850,5"); boş = henüz girilmedi (yalnızca elle). */
  price: string;
  /** 'YYYY-MM-DD'; yalnızca elle fiyat girildiyse gönderilir. */
  priceDate: string;
}

/**
 * Yeni kayıtta ve tarihi olmayan kayıtta fiyat tarihi bugünle başlar. Otomatik kayıtta fiyat/tarih alanları
 * boş başlar (Elle'ye geçilirse bugünle doldurulur).
 */
export function assetPriceToForm(p: AssetPrice | null | undefined, today: string): AssetPriceFormValues {
  const auto = !!p?.marketSource;
  return {
    mode: auto ? 'auto' : 'manual',
    marketSource: p?.marketSource ?? null,
    name: p?.name ?? '',
    unit: p?.unit ?? AssetUnit.Piece,
    price: auto ? '' : decimalToInput(p?.price),
    priceDate: (auto ? null : p?.priceDate) ?? today,
  };
}

/** Kaynak seçilince: birim kaynağa kilitlenir, ad boşsa kaynağın adıyla dolar. */
export function applyMarketSource(
  v: AssetPriceFormValues,
  source: Pick<MarketPriceSource, 'key' | 'name' | 'unit'>,
): AssetPriceFormValues {
  return {
    ...v,
    marketSource: source.key,
    unit: source.unit,
    name: v.name.trim() ? v.name : source.name,
  };
}

export type AssetPriceFormErrors = Partial<Record<'name' | 'price' | 'marketSource', string>>;

export function validateAssetPrice(v: AssetPriceFormValues): AssetPriceFormErrors {
  const errors: AssetPriceFormErrors = {};
  const name = v.name.trim();
  if (!name) errors.name = 'validation.required';
  else if (name.length > 100) errors.name = vmsg('validation.maxLength', { max: 100 });
  if (v.mode === 'auto') {
    if (!v.marketSource) errors.marketSource = 'validation.required';
    return errors;
  }
  const price = parseDecimalInput(v.price);
  if (price !== null && price <= 0) errors.price = 'validation.positive';
  return errors;
}

/** Otomatikte fiyat/tarih gönderilmez; elle fiyat boşsa tarih de gönderilmez (fiyat varsa tarih zorunlu). */
export function assetPriceFormToRequest(v: AssetPriceFormValues): SaveAssetPriceRequest {
  if (v.mode === 'auto') {
    return { name: v.name.trim(), unit: v.unit, marketSource: v.marketSource, price: null, priceDate: null };
  }
  const price = parseDecimalInput(v.price);
  return {
    name: v.name.trim(),
    unit: v.unit,
    marketSource: null,
    price,
    priceDate: price === null ? null : v.priceDate,
  };
}
