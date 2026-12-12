// Backend: Abacasa.Application/Features/Expenses/Dtos
// (ExpenseListDto, ExpenseDto, ExpenseSummaryDto, Create/UpdateExpenseDto).

import type { PaymentMethodType } from '@/lib/domain/enums';
import type { Period } from '@/lib/format/period';

/** GET /api/Expenses (liste öğesi); POST/PUT de bunu döner. */
export interface Expense {
  id: number;
  /** 'YYYY-MM-DD' */
  date: string;
  amount: number;
  description: string | null;
  categoryId: number;
  categoryName: string;
  categoryIcon?: string | null;
  paymentMethodId: number;
  paymentMethodName: string;
  paymentMethodType: PaymentMethodType;
  /** Boşsa harcama hanenindir. */
  ownerPersonId: number | null;
  ownerPersonName: string | null;
  /** Bağlı mülk (isteğe bağlı); mülkün yıl özetinde gider olarak görünür. */
  propertyId?: number | null;
  propertyName?: string | null;
  createdDate: string;
}

/** GET /api/Expenses/{id}: liste alanları + denetim alanları. */
export interface ExpenseDetail extends Expense {
  createdBy?: number | null;
  updatedDate?: string | null;
  updatedBy?: number | null;
}

/** Liste ve özet aynı süzgeçleri kullanır. Tarihler dahil (start ≤ date ≤ end). */
export interface ExpenseFilters {
  searchTerm?: string;
  /** Takvim ayı ya da kart dönemi. */
  period?: Period;
  categoryId?: number;
  paymentMethodId?: number;
  ownerPersonId?: number;
}

export interface ExpenseCategoryTotal {
  categoryId: number;
  categoryName: string;
  categoryIcon?: string | null;
  total: number;
}

export interface ExpensePaymentMethodTotal {
  paymentMethodId: number;
  paymentMethodName: string;
  type: PaymentMethodType;
  total: number;
}

/** GET /api/Expenses/summary */
export interface ExpenseSummary {
  /** Yemek kartı hariç. */
  total: number;
  mealCardTotal: number;
  count: number;
  /** Yemek kartı hariç. */
  byCategory: ExpenseCategoryTotal[];
  /** Yemek kartı dahil. */
  byPaymentMethod: ExpensePaymentMethodTotal[];
}

export interface CreateExpenseRequest {
  /** 'YYYY-MM-DD' */
  date: string;
  amount: number;
  description: string | null;
  categoryId: number;
  paymentMethodId: number;
  /** Boşsa harcama hanenindir. */
  ownerPersonId: number | null;
  /** Bağlı mülk; boşsa mülke bağlı değil. */
  propertyId: number | null;
}

/** id yalnızca route için; gövdede backend yok sayar. */
export interface UpdateExpenseRequest extends CreateExpenseRequest {
  id: number;
}

/** Sesli kayıtta eksik kalabilecek alanlar; sunucu bu sırayla döner. */
export type VoiceMissingField = 'amount' | 'category' | 'paymentMethod';

/** POST /api/Expenses/voice-parse: cümlenin çözümü (kayıt oluşturmaz). */
export interface VoiceParseResult {
  text: string;
  /** 'YYYY-MM-DD'; cümlede tarih yoksa bugün (İstanbul). */
  date: string;
  /** Cümlede tarih geçti mi. */
  dateSpoken: boolean;
  amount: number | null;
  categoryId: number | null;
  categoryName: string | null;
  paymentMethodId: number | null;
  paymentMethodName: string | null;
  description: string | null;
  /** Eksik alanlar (amount → category → paymentMethod sırasıyla); tamamsa boş. */
  missing: VoiceMissingField[];
}

/** GET /api/Expenses/entry-hints: açıklama ipucu (son 1 yılın plan dışı harcamalarından; sık → az). */
export interface ExpenseDescriptionHint {
  description: string;
  categoryId: number;
  paymentMethodId: number;
  ownerPersonId?: number | null;
  propertyId?: number | null;
  lastAmount: number;
  /** 'YYYY-MM-DD' */
  lastDate: string;
  count: number;
}

/** Kategorinin son kaydındaki ödeme aracı / kişi / mülk. */
export interface ExpenseCategoryHint {
  categoryId: number;
  paymentMethodId: number;
  ownerPersonId?: number | null;
  propertyId?: number | null;
}

/** GET /api/Expenses/entry-hints (Expenses.Create): hızlı giriş önerileri; istemci yazdıkça yerelde süzer. */
export interface ExpenseEntryHints {
  descriptions: ExpenseDescriptionHint[];
  categories: ExpenseCategoryHint[];
}
