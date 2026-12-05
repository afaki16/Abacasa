/* eslint-disable @typescript-eslint/no-redeclare -- enum yerine "sabit nesne + aynı adlı tip" kalıbı (ör. Currency.USD ve Currency tipi) */
// Backend enum'larının aynası (JSON'da string olarak gelir; JsonStringEnumConverter).
// Etiketler çeviriden gelir: enumLabel('currency', 'USD') → "Dolar" / "US dollar".

import { t } from '@/lib/i18n';

export const Currency = { TRY: 'TRY', USD: 'USD', EUR: 'EUR', QuarterGold: 'QuarterGold' } as const;
export type Currency = (typeof Currency)[keyof typeof Currency];
/** Kur girilebilen birimler (TRY'nin kuru yoktur). */
export const FOREIGN_CURRENCIES: readonly Currency[] = ['USD', 'EUR', 'QuarterGold'];

export const PaymentMethodType = { Cash: 'Cash', BankAccount: 'BankAccount', CreditCard: 'CreditCard', MealCard: 'MealCard' } as const;
export type PaymentMethodType = (typeof PaymentMethodType)[keyof typeof PaymentMethodType];

export const RecurringPaymentKind = {
  Subscription: 'Subscription',
  Bill: 'Bill',
  Installment: 'Installment',
  Donation: 'Donation',
} as const;
export type RecurringPaymentKind = (typeof RecurringPaymentKind)[keyof typeof RecurringPaymentKind];

export const DonationKind = { Donation: 'Donation', Zakat: 'Zakat', Scholarship: 'Scholarship' } as const;
export type DonationKind = (typeof DonationKind)[keyof typeof DonationKind];

export const FundMovementType = { Use: 'Use', Return: 'Return' } as const;
export type FundMovementType = (typeof FundMovementType)[keyof typeof FundMovementType];

export const VehicleObligationType = {
  TrafficInsurance: 'TrafficInsurance',
  Kasko: 'Kasko',
  Inspection: 'Inspection',
  Mtv: 'Mtv',
  Maintenance: 'Maintenance',
  /** Araca ait diğer giderler; geçerlilik sonu yok (işlem tarihiyle aynı), hatırlatma yok */
  Other: 'Other',
} as const;
export type VehicleObligationType = (typeof VehicleObligationType)[keyof typeof VehicleObligationType];

export const VehicleType = {
  Car: 'Car',
  Motorcycle: 'Motorcycle',
  LightCommercial: 'LightCommercial',
  Truck: 'Truck',
  Other: 'Other',
} as const;
export type VehicleType = (typeof VehicleType)[keyof typeof VehicleType];

export const PropertyType = {
  Residence: 'Residence',
  Commercial: 'Commercial',
  Land: 'Land',
  SummerHouse: 'SummerHouse',
  Other: 'Other',
} as const;
export type PropertyType = (typeof PropertyType)[keyof typeof PropertyType];

export const PropertyObligationType = {
  Dask: 'Dask',
  HomeInsurance: 'HomeInsurance',
  LeaseContract: 'LeaseContract',
  /** Mülke ait diğer giderler; geçerlilik sonu yok (işlem tarihiyle aynı), hatırlatma yok */
  Other: 'Other',
} as const;
export type PropertyObligationType = (typeof PropertyObligationType)[keyof typeof PropertyObligationType];

export const AssetKind = { Cash: 'Cash', Gold: 'Gold', Silver: 'Silver', Jewelry: 'Jewelry', Other: 'Other' } as const;
export type AssetKind = (typeof AssetKind)[keyof typeof AssetKind];

/** Mal varlığının TL değeri nasıl bulunur: kur, hanenin fiyat listesi ya da elle girilen değer. */
export const AssetValuation = { Currency: 'Currency', Price: 'Price', Manual: 'Manual' } as const;
export type AssetValuation = (typeof AssetValuation)[keyof typeof AssetValuation];

export const AssetUnit = { Piece: 'Piece', Gram: 'Gram', Unit: 'Unit' } as const;
export type AssetUnit = (typeof AssetUnit)[keyof typeof AssetUnit];

export const LedgerDirection = { Income: 'Income', Expense: 'Expense' } as const;
export type LedgerDirection = (typeof LedgerDirection)[keyof typeof LedgerDirection];

export type HouseholdRole = 'Admin' | 'Member';

/** Çeviri dosyasındaki enum grubu (enums.<grup>.<değer>). */
export type EnumGroup =
  | 'currency'
  | 'paymentMethodType'
  | 'recurringPaymentKind'
  | 'donationKind'
  | 'fundMovementType'
  | 'vehicleObligationType'
  | 'vehicleType'
  | 'propertyType'
  | 'propertyObligationType'
  | 'assetKind'
  | 'assetValuation'
  | 'assetUnit'
  | 'ledgerDirection'
  | 'householdRole';

/** Enum değerinin görünen adı; bilinmeyen değer olduğu gibi döner. */
export function enumLabel(group: EnumGroup, value: string | null | undefined): string {
  if (!value) return '';
  return t(`enums.${group}.${value}`, { defaultValue: value });
}

/** Seçici listeleri için: [{ value, label }]. */
export function enumOptions<T extends string>(group: EnumGroup, values: Record<string, T>): { value: T; label: string }[] {
  return Object.values(values).map((value) => ({ value, label: enumLabel(group, value) }));
}
