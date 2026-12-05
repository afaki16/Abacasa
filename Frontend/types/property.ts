export enum PropertyType {
  Residence = 'Residence',
  Commercial = 'Commercial',
  Land = 'Land',
  SummerHouse = 'SummerHouse',
  Other = 'Other'
}

export enum PropertyObligationType {
  Dask = 'Dask',
  HomeInsurance = 'HomeInsurance',
  LeaseContract = 'LeaseContract',
  /** Mülke ait diğer giderler; geçerlilik sonu yok (işlem tarihiyle aynı), hatırlatma yok */
  Other = 'Other'
}

export interface Property {
  id: number
  name: string
  type: PropertyType
  /** Boşsa mülk hanenindir */
  ownerPersonId?: number | null
  ownerName?: string | null
  address?: string | null
  isActive: boolean
  note?: string | null
  /** Her tür için güncel kayıt (Diğer gider hariç) */
  current: { type: PropertyObligationType; validUntil: string; lastAmount: number | null }[]
  createdDate: string
}

export interface CreatePropertyRequest {
  name: string
  type: PropertyType
  ownerPersonId?: number
  address?: string
  note?: string
}

export interface UpdatePropertyRequest extends CreatePropertyRequest {
  id: number
  isActive: boolean
}

export interface PropertyObligation {
  id: number
  propertyId: number
  type: PropertyObligationType
  /** 'YYYY-MM-DD' */
  date: string
  validUntil: string
  amount?: number | null
  note?: string | null
  expenseId?: number | null
  /** Bağlı harcama canlı mı */
  hasExpense: boolean
  createdDate: string
}

export interface SavePropertyObligationRequest {
  type: PropertyObligationType
  date: string
  validUntil: string
  amount?: number
  note?: string
  /** "Harcama olarak da kaydet"; bağlı harcama varsa yok sayılır */
  createExpense: boolean
  categoryId?: number
  paymentMethodId?: number
}

/** Aktif mülkün güncel kaydı; geçerlilik sonu bugünden 30 gün içinde ya da geçmiş */
export interface PropertyReminder {
  propertyId: number
  propertyName: string
  type: PropertyObligationType
  validUntil: string
  lastAmount: number | null
  /** Eksi ise gecikmiş gün sayısı */
  daysLeft: number
  isOverdue: boolean
}

/** Mülk yıllık özetinde bir satır: gelir kalemi, harcama kategorisi ya da elle gider kalemi */
export interface PropertySummaryLine {
  key: string
  source: 'category' | 'manual'
  id: number
  name: string
  /** 12 ay; null "kayıt yok" */
  months: (number | null)[]
  total: number
}

export interface PropertyYearSummary {
  propertyId: number
  name: string
  type: PropertyType
  ownerName: string | null
  isActive: boolean
  year: number
  incomeByMonth: number[]
  expenseByMonth: number[]
  incomeTotal: number
  expenseTotal: number
  netTotal: number
  /** Mülke bağlı yıllık tablo gelir kalemleri (ör. kira) */
  incomeLines: PropertySummaryLine[]
  /** Mülke bağlı harcamalar (kategoriye göre) ve elle gider kalemleri (ör. aidat) */
  expenseLines: PropertySummaryLine[]
  /** Güncel kira sözleşmesi (yalnızca tüm mülkler özetinde); amount aylık kira */
  lease?: { date: string; validUntil: string; amount: number | null } | null
}

/** Tüm mülklerin yıllık özeti ve genel toplamlar */
export interface PropertiesYearSummary {
  year: number
  properties: PropertyYearSummary[]
  incomeByMonth: number[]
  expenseByMonth: number[]
  incomeTotal: number
  expenseTotal: number
  netTotal: number
}
