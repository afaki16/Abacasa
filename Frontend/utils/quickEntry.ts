// Harcama hızlı giriş satırının saf yardımcıları (tutar ayrıştırma, öneri süzme/sıralama)
import type { ExpenseDescriptionHint } from '~/types'

/** Türkçe büyük/küçük harf duyarsız karşılaştırma için normalleştirir */
export const normalizeTr = (value: string | null | undefined): string =>
  (value ?? '').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim()

/**
 * Türkçe biçimli tutarı sayıya çevirir: "1.080,00", "1080", "1080,5", "390", "1.080", "10.5".
 * Geçersiz, sıfır ya da negatifse null döner. 2 haneye yuvarlar.
 */
export const parseAmountTr = (input: string | number | null | undefined): number | null => {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') return Number.isFinite(input) && input > 0 ? Math.round(input * 100) / 100 : null

  let s = input.replace(/\s|₺|tl/gi, '')
  if (!s) return null

  if (s.includes(',')) {
    // Virgül ondalık ayıracı; noktalar binlik
    if (s.indexOf(',') !== s.lastIndexOf(',')) return null
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (s.includes('.')) {
    // Yalnızca nokta: "1.080" / "1.080.000" binlik; aksi halde ondalık ("10.5")
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
    else if (s.indexOf('.') !== s.lastIndexOf('.')) return null
  }

  if (!/^\d+(\.\d+)?$/.test(s) && !/^\.\d+$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100) / 100
}

export type QuickSuggestion =
  | { kind: 'description'; key: string; label: string; hint: ExpenseDescriptionHint }
  | { kind: 'category'; key: string; label: string; categoryId: number }

/** 0: başta eşleşir, 1: bir kelimenin başında, 2: içinde, -1: eşleşmez */
const matchRank = (text: string, query: string): number => {
  const n = normalizeTr(text)
  if (n.startsWith(query)) return 0
  if (n.includes(' ' + query)) return 1
  if (n.includes(query)) return 2
  return -1
}

/**
 * Açıklama alanı önerileri: açıklama ipuçları ve kategori adları.
 * Başta eşleşenler önce; eşit durumda açıklamalar kategorilerden önce, açıklamalar count'a göre.
 */
export const buildQuickSuggestions = (
  query: string,
  descriptions: ExpenseDescriptionHint[],
  categories: { id: number; name: string }[],
  limit = 8
): QuickSuggestion[] => {
  const q = normalizeTr(query)
  if (!q) return []

  const ranked: { s: QuickSuggestion; rank: number; type: number; count: number; order: number }[] = []
  descriptions.forEach((d, i) => {
    const rank = matchRank(d.description, q)
    if (rank < 0) return
    ranked.push({ s: { kind: 'description', key: `d:${d.description}`, label: d.description, hint: d }, rank, type: 0, count: d.count, order: i })
  })
  categories.forEach((c, i) => {
    const rank = matchRank(c.name, q)
    if (rank < 0) return
    ranked.push({ s: { kind: 'category', key: `c:${c.id}`, label: c.name, categoryId: c.id }, rank, type: 1, count: 0, order: i })
  })

  ranked.sort((a, b) => a.rank - b.rank || a.type - b.type || b.count - a.count || a.order - b.order)
  return ranked.slice(0, limit).map((r) => r.s)
}

/** Yazılan açıklamayla birebir eşleşen ipucu (Türkçe harf duyarsız) */
export const findExactDescription = (text: string, descriptions: ExpenseDescriptionHint[]) => {
  const q = normalizeTr(text)
  if (!q) return undefined
  return descriptions.find((d) => normalizeTr(d.description) === q)
}

/** Yazarak süzülen seçim: başta eşleşenler önce, sonra kelime başı, sonra içerenler; aynı derecede liste sırası korunur */
export const filterOptions = <T extends { title: string }>(items: T[], query: string): T[] => {
  const q = normalizeTr(query)
  if (!q) return items
  return items
    .map((item, order) => ({ item, order, rank: matchRank(item.title, q) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((x) => x.item)
}
