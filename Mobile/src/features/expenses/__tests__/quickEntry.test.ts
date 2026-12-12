import {
  applyHint,
  findCategoryHint,
  findExactDescription,
  foldTr,
  formParamsToValues,
  parseTurkishAmount,
  quickToFormParams,
  shiftIsoDate,
  suggestEntries,
  type HintContext,
  type QuickSelection,
} from '../quickEntry';
import type { ExpenseDescriptionHint, ExpenseEntryHints } from '../types';

const desc = (description: string, count: number, extra: Partial<ExpenseDescriptionHint> = {}): ExpenseDescriptionHint => ({
  description,
  categoryId: 1,
  paymentMethodId: 10,
  ownerPersonId: null,
  propertyId: null,
  lastAmount: 100,
  lastDate: '2026-12-01',
  count,
  ...extra,
});

const HINTS: ExpenseEntryHints = {
  descriptions: [
    desc('Market alışverişi', 9, { categoryId: 2 }),
    desc('Su', 4),
    desc('İlaç', 3, { categoryId: 3 }),
    desc('Ekmek market', 12, { categoryId: 2 }),
    desc('Silinmiş kategori', 50, { categoryId: 99 }),
  ],
  categories: [{ categoryId: 4, paymentMethodId: 11, ownerPersonId: 7, propertyId: 5 }],
};

const CATEGORIES = [
  { id: 1, name: 'Fatura' },
  { id: 2, name: 'Market' },
  { id: 3, name: 'Sağlık' },
  { id: 4, name: 'PiliçBox' },
];

describe('parseTurkishAmount', () => {
  it.each([
    ['1080', 1080],
    ['1080,5', 1080.5],
    ['1.080,00', 1080],
    ['1.080', 1080],
    ['1.234.567,89', 1234567.89],
    ['12.50', 12.5],
    ['12.5', 12.5],
    [' ₺710 ', 710],
    ['710 TL', 710],
    [',5', 0.5],
    ['0', 0],
    ['10,', 10],
  ])('%s → %s', (text, expected) => {
    expect(parseTurkishAmount(text)).toBe(expected);
  });

  it.each(['', '  ', 'abc', '1,2,3', '1,234', '12.3456', '1.08,00', '-5', '1..0'])('geçersiz: "%s"', (text) => {
    expect(parseTurkishAmount(text)).toBeNull();
  });
});

describe('foldTr', () => {
  it('Türkçe büyük/küçük harf duyarsız; İ/I/ı/i aynı', () => {
    expect(foldTr('İLAÇ')).toBe(foldTr('ilaç'));
    expect(foldTr('IKEA')).toBe(foldTr('ikea'));
    expect(foldTr('  Piliç   Box ')).toBe('piliç box');
  });
});

describe('suggestEntries', () => {
  it('boş sorguda en sık açıklamalar; silinmiş kategoriye bağlı olan önerilmez', () => {
    const result = suggestEntries('', HINTS, CATEGORIES);
    expect(result.map((s) => s.label)).toEqual(['Ekmek market', 'Market alışverişi', 'Su', 'İlaç']);
    expect(result.every((s) => s.kind === 'description')).toBe(true);
  });

  it('baştan eşleşenler önce, sonra sıklık; ardından kategori adları', () => {
    const result = suggestEntries('mar', HINTS, CATEGORIES);
    expect(result.map((s) => `${s.kind}:${s.label}`)).toEqual([
      'description:Market alışverişi',
      'description:Ekmek market',
      'category:Market',
    ]);
  });

  it('harf duyarsız (Türkçe) ve kategori adını önerir', () => {
    expect(suggestEntries('İLA', HINTS, CATEGORIES).map((s) => s.label)).toEqual(['İlaç']);
    expect(suggestEntries('piliç', HINTS, CATEGORIES)).toEqual([
      { kind: 'category', key: 'c:4', label: 'PiliçBox', categoryId: 4 },
    ]);
  });

  it('kategori adı bir açıklamayla aynıysa tekrar edilmez; sınır uygulanır', () => {
    const hints: ExpenseEntryHints = { descriptions: [desc('Market', 1, { categoryId: 2 })], categories: [] };
    expect(suggestEntries('market', hints, CATEGORIES).map((s) => s.kind)).toEqual(['description']);
    expect(suggestEntries('', HINTS, CATEGORIES, 2)).toHaveLength(2);
  });

  it('ipucu yoksa yalnızca kategoriler', () => {
    expect(suggestEntries('sağ', undefined, CATEGORIES).map((s) => s.label)).toEqual(['Sağlık']);
    expect(suggestEntries('', undefined, CATEGORIES)).toEqual([]);
  });
});

describe('findExactDescription / findCategoryHint', () => {
  it('birebir (harf duyarsız) eşleşme', () => {
    expect(findExactDescription('  su ', HINTS)?.description).toBe('Su');
    expect(findExactDescription('ilaç', HINTS)?.categoryId).toBe(3);
    expect(findExactDescription('Sut', HINTS)).toBeNull();
    expect(findExactDescription('', HINTS)).toBeNull();
  });

  it('kategori ipucu', () => {
    expect(findCategoryHint(HINTS, 4)?.paymentMethodId).toBe(11);
    expect(findCategoryHint(HINTS, 1)).toBeNull();
    expect(findCategoryHint(HINTS, null)).toBeNull();
  });
});

describe('applyHint', () => {
  const current: QuickSelection = { categoryId: null, paymentMethodId: 10, ownerPersonId: 8, propertyId: null };
  const ctx: HintContext = { activePaymentMethodIds: [10, 11], personIds: [7, 8], propertyIds: [5], applyDetails: true };
  const hint = HINTS.categories[0];

  it('kategori, ödeme aracı, kişi ve mülk dolar', () => {
    expect(applyHint(current, hint, ctx)).toEqual({ categoryId: 4, paymentMethodId: 11, ownerPersonId: 7, propertyId: 5 });
  });

  it('ödeme aracı elle seçildiyse yalnızca kategori', () => {
    expect(applyHint(current, hint, { ...ctx, applyDetails: false })).toEqual({ ...current, categoryId: 4 });
  });

  it('pasif ödeme aracı mevcut seçimi bozmaz; bilinmeyen kişi haneye döner; mülk modülü kapalıysa mülk yok', () => {
    expect(
      applyHint(current, hint, { activePaymentMethodIds: [10], personIds: [8], propertyIds: null, applyDetails: true }),
    ).toEqual({ categoryId: 4, paymentMethodId: 10, ownerPersonId: null, propertyId: null });
  });

  it('ipucu yoksa değişmez', () => {
    expect(applyHint(current, null, ctx)).toBe(current);
  });
});

describe('shiftIsoDate', () => {
  it('ay ve yıl sınırını geçer', () => {
    expect(shiftIsoDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftIsoDate('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('Ayrıntılı form parametreleri', () => {
  it('hızlı giriş değerleri gidip gelir', () => {
    const params = quickToFormParams({
      date: '2026-12-10',
      amount: 1080.5,
      description: ' PiliçBox ',
      selection: { categoryId: 4, paymentMethodId: 11, ownerPersonId: null, propertyId: 5 },
    });
    expect(params).toEqual({
      date: '2026-12-10',
      amount: '1080.5',
      description: 'PiliçBox',
      categoryId: '4',
      paymentMethodId: '11',
      propertyId: '5',
    });
    expect(formParamsToValues({ ...params })).toEqual({
      date: '2026-12-10',
      amount: '1080,50',
      description: 'PiliçBox',
      categoryId: 4,
      paymentMethodId: 11,
      propertyId: 5,
    });
  });

  it('boş ve geçersiz değerler atlanır', () => {
    expect(
      quickToFormParams({ date: '2026-12-10', amount: null, description: '', selection: {
        categoryId: null, paymentMethodId: null, ownerPersonId: null, propertyId: null,
      } }),
    ).toEqual({ date: '2026-12-10' });
    expect(formParamsToValues({ date: 'dün', amount: '-3', categoryId: 'x', ownerPersonId: ['2', '3'] })).toEqual({
      ownerPersonId: 2,
    });
  });
});
