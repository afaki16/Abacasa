import type { PaymentMethodType } from './paymentMethod'

export interface Expense {
  id: number
  /** 'YYYY-MM-DD' */
  date: string
  amount: number
  description?: string
  categoryId: number
  categoryName: string
  categoryIcon?: string | null
  paymentMethodId: number
  paymentMethodName: string
  paymentMethodType: PaymentMethodType
  /** Boşsa harcama hanenindir */
  ownerPersonId?: number
  ownerPersonName?: string
  /** Bağlı mülk; boşsa mülke bağlı değil */
  propertyId?: number | null
  propertyName?: string | null
  createdDate: string
}

export interface CreateExpenseRequest {
  date: string
  amount: number
  description?: string
  categoryId: number
  paymentMethodId: number
  ownerPersonId?: number
  propertyId?: number | null
}

export interface UpdateExpenseRequest extends CreateExpenseRequest {
  id: number
}

export interface ExpenseFilters {
  startDate?: string
  endDate?: string
  categoryId?: number
  paymentMethodId?: number
  ownerPersonId?: number
  propertyId?: number
}

export interface ExpenseSummary {
  /** Yemek kartı hariç */
  total: number
  mealCardTotal: number
  count: number
  byCategory: { categoryId: number; categoryName: string; categoryIcon?: string | null; total: number }[]
  byPaymentMethod: { paymentMethodId: number; paymentMethodName: string; type: PaymentMethodType; total: number }[]
}

/** Hızlı giriş önerisi: açıklamanın son plan dışı kaydındaki alanlar */
export interface ExpenseDescriptionHint {
  description: string
  categoryId: number
  paymentMethodId: number
  ownerPersonId?: number | null
  propertyId?: number | null
  lastAmount: number
  /** 'YYYY-MM-DD' */
  lastDate: string
  count: number
}

/** Hızlı giriş önerisi: kategorinin son kaydındaki ödeme aracı/kişi/mülk */
export interface ExpenseCategoryHint {
  categoryId: number
  paymentMethodId: number
  ownerPersonId?: number | null
  propertyId?: number | null
}

export interface ExpenseEntryHints {
  descriptions: ExpenseDescriptionHint[]
  categories: ExpenseCategoryHint[]
}
