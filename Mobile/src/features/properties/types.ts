// Backend: Abacasa.Application/Features/Properties/Dtos (PropertyDto, Create/UpdatePropertyDto, PropertyObligationDto,
// SavePropertyObligationDto, PropertyReminderDto, PropertyYearSummaryDto).

import type { PropertyObligationType, PropertyType } from '@/lib/domain/enums';

/** Her tür için mülkün güncel kaydı (Diğer gider hariç). */
export interface PropertyCurrent {
  type: PropertyObligationType;
  validUntil: string;
  lastAmount: number | null;
}

/** GET /api/Properties (liste öğesi) ve GET /api/Properties/{id} aynı alanları döner. */
export interface Property {
  id: number;
  name: string;
  type: PropertyType;
  /** Boşsa mülk hanenindir. */
  ownerPersonId: number | null;
  ownerName: string | null;
  address: string | null;
  isActive: boolean;
  note: string | null;
  current: PropertyCurrent[];
  createdDate: string;
}

export interface PropertyListParams {
  searchTerm?: string;
  isActive?: boolean;
}

export interface CreatePropertyRequest {
  name: string;
  type: PropertyType;
  ownerPersonId?: number | null;
  address?: string | null;
  note?: string | null;
}

export interface UpdatePropertyRequest extends CreatePropertyRequest {
  id: number;
  isActive: boolean;
}

/** Mülk işlemi (DASK, konut sigortası, kira sözleşmesi, diğer gider). */
export interface PropertyObligation {
  id: number;
  propertyId: number;
  type: PropertyObligationType;
  /** 'YYYY-MM-DD' */
  date: string;
  validUntil: string;
  amount: number | null;
  note: string | null;
  expenseId: number | null;
  /** Bağlı harcama canlı mı; canlıysa tarih/tutar değişikliği ve silme harcamaya yansır. */
  hasExpense: boolean;
  createdDate: string;
}

/** İşlem ekleme ve güncelleme ortak gövdesi. */
export interface SavePropertyObligationRequest {
  type: PropertyObligationType;
  date: string;
  validUntil: string;
  amount?: number;
  note?: string;
  /** "Harcama olarak da kaydet"; bağlı harcama varsa yok sayılır. */
  createExpense: boolean;
  categoryId?: number;
  paymentMethodId?: number;
}

/** Form değerleri (boş alanlar null); buildPropertyObligationRequest ile gövdeye çevrilir. */
export interface PropertyObligationFormValues {
  type: PropertyObligationType;
  date: string;
  validUntil: string;
  amount: number | null;
  note: string | null;
  createExpense: boolean;
  categoryId: number | null;
  paymentMethodId: number | null;
}

export interface CreatePropertyObligationVariables extends SavePropertyObligationRequest {
  propertyId: number;
}

export interface UpdatePropertyObligationVariables extends SavePropertyObligationRequest {
  propertyId: number;
  obligationId: number;
}

/** Silinen işlemin harcaması varsa (hasExpense) harcama da silinir; önbellek için bildirilir. */
export interface DeletePropertyObligationVariables {
  propertyId: number;
  obligationId: number;
  hasExpense: boolean;
}

/** Aktif mülkün güncel kaydı; geçerlilik sonu bugünden 30 gün içinde ya da geçmiş. Hiçbir toplama girmez. */
export interface PropertyReminder {
  propertyId: number;
  propertyName: string;
  type: PropertyObligationType;
  validUntil: string;
  lastAmount: number | null;
  /** Eksi ise gecikmiş gün sayısı. */
  daysLeft: number;
  isOverdue: boolean;
}

/** Yıl özetindeki satır: kategori (harcama/sabit ödeme) ya da elle girilen yıllık tablo kalemi. */
export interface PropertySummaryLine {
  key: string;
  source: 'category' | 'manual';
  id: number;
  name: string;
  /** 12 ay; null: o ay kayıt yok. */
  months: (number | null)[];
  total: number;
}

/** GET /api/Properties/{id}/summary?year= */
export interface PropertyYearSummary {
  propertyId: number;
  name: string;
  type: PropertyType;
  ownerName: string | null;
  isActive: boolean;
  year: number;
  incomeByMonth: number[];
  expenseByMonth: number[];
  incomeTotal: number;
  expenseTotal: number;
  netTotal: number;
  incomeLines: PropertySummaryLine[];
  expenseLines: PropertySummaryLine[];
}

/** GET /api/Properties/summary?year= (tüm mülkler). */
export interface PropertiesYearSummary {
  year: number;
  properties: PropertyYearSummary[];
  incomeByMonth: number[];
  expenseByMonth: number[];
  incomeTotal: number;
  expenseTotal: number;
  netTotal: number;
}
