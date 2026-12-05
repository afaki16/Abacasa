import i18n from '@/lib/i18n';

import {
  applyMarketSource,
  assetFormSchema,
  assetFormToRequest,
  assetPriceFormToRequest,
  assetPriceToForm,
  assetToForm,
  decimalToInput,
  validateAssetPrice,
} from '../assetForm';
import {
  assetListRows,
  assetQuantityText,
  formatDateTime,
  formatQuantity,
  formatUnitPrice,
  ownerChips,
} from '../assetList';
import type { Asset, AssetPrice } from '../types';

beforeAll(async () => {
  await i18n.changeLanguage('tr');
});

const asset = (patch: Partial<Asset>): Asset => ({
  id: 1,
  name: 'Dolar',
  kind: 'Cash',
  ownerPersonId: 10,
  ownerName: 'Ayşe',
  valuation: 'Currency',
  currency: 'USD',
  assetPriceId: null,
  assetPriceName: null,
  quantity: 1500,
  unit: null,
  manualValue: null,
  note: null,
  unitPrice: 42.5,
  unitPriceDate: '2026-12-02',
  valueInTry: 63750,
  createdDate: '2026-12-02T10:00:00Z',
  ...patch,
});

describe('miktar ve fiyat biçimi', () => {
  it('sondaki sıfırlar atılır, en fazla 4 ondalık', () => {
    expect(formatQuantity(1500)).toBe('1.500');
    expect(formatQuantity(100)).toBe('100');
    expect(formatQuantity(0)).toBe('0');
    expect(formatQuantity(36.5)).toBe('36,5');
    expect(formatQuantity(0.1234)).toBe('0,1234');
  });

  it('birim fiyat 2 ondalığa sığıyorsa para biçimi', () => {
    expect(formatUnitPrice(3150)).toBe('₺3.150,00');
    expect(formatUnitPrice(38.125)).toBe('₺38,1250');
  });

  it('miktar metni değerlemeye göre birim / para birimi', () => {
    expect(assetQuantityText(asset({}))).toBe('1.500 USD');
    expect(assetQuantityText(asset({ currency: 'TRY', quantity: 2500.5 }))).toBe('2.500,5 TL');
    expect(assetQuantityText(asset({ currency: 'QuarterGold', quantity: 3 }))).toBe('3 çeyrek');
    expect(assetQuantityText(asset({ valuation: 'Price', currency: null, unit: 'Gram', quantity: 36 }))).toBe(
      '36 gr',
    );
    expect(assetQuantityText(asset({ valuation: 'Manual', currency: null, unit: 'Piece', quantity: 2 }))).toBe(
      '2 adet',
    );
  });
});

describe('sahibe göre gruplama', () => {
  it('her sahip için başlık + kalemler; hane ortak en sonda', () => {
    const rows = assetListRows([
      asset({ id: 1, ownerPersonId: null, ownerName: null }),
      asset({ id: 2 }),
      asset({ id: 3 }),
      asset({ id: 4, ownerPersonId: 11, ownerName: 'Mehmet' }),
    ]);
    expect(rows.map((r) => (r.type === 'header' ? r.name : r.asset.id))).toEqual([
      'Ayşe',
      2,
      3,
      'Mehmet',
      4,
      'Hane ortak',
      1,
    ]);
    const ayse = rows.filter((r) => r.type === 'asset').slice(0, 2);
    expect(ayse.map((r) => r.type === 'asset' && [r.first, r.last])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it('boş liste satır üretmez', () => {
    expect(assetListRows([])).toEqual([]);
  });

  it('kişi çipleri: hane ortak 0 değeriyle en sonda', () => {
    const chips = ownerChips({
      byPerson: [
        { personId: null, name: null, totalInTry: 1000, count: 1, missingValueCount: 0 },
        { personId: 10, name: 'Ayşe', totalInTry: 63750, count: 2, missingValueCount: 1 },
      ],
    });
    expect(chips.map((c) => [c.value, c.label, c.totalInTry])).toEqual([
      [10, 'Ayşe', 63750],
      [0, 'Hane ortak', 1000],
    ]);
    expect(ownerChips(undefined)).toEqual([]);
  });
});

describe('kalem formu', () => {
  const base = assetToForm();

  it('miktar zorunlu ve sıfırdan büyük; çeyrek tam sayı', () => {
    const empty = assetFormSchema.safeParse({ ...base, name: 'Dolar' });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues.map((i) => i.message)).toContain('validation.required');
    const zero = assetFormSchema.safeParse({ ...base, name: 'Dolar', quantity: '0' });
    expect(zero.error?.issues.map((i) => i.message)).toContain('validation.positive');
    const quarter = assetFormSchema.safeParse({
      ...base,
      name: 'Çeyrek',
      currency: 'QuarterGold',
      quantity: '2,5',
    });
    expect(quarter.error?.issues.map((i) => i.message)).toContain('validation.wholeNumber');
  });

  it('fiyat listesinde fiyat kalemi zorunlu', () => {
    const r = assetFormSchema.safeParse({ ...base, name: 'Altın', valuation: 'Price', quantity: '3' });
    expect(r.error?.issues.map((i) => i.path.join('.'))).toEqual(['assetPriceId']);
  });

  it("değerlemeye ait olmayan alanlar null gönderilir", () => {
    const values = { ...base, name: ' Pırlanta ', quantity: '36', manualValue: '150000,5', note: '' };
    expect(assetFormToRequest({ ...values, valuation: 'Manual', unit: 'Gram' })).toEqual({
      name: 'Pırlanta',
      kind: 'Cash',
      ownerPersonId: null,
      valuation: 'Manual',
      currency: null,
      assetPriceId: null,
      quantity: 36,
      unit: 'Gram',
      manualValue: 150000.5,
      note: null,
    });
    expect(assetFormToRequest({ ...values, valuation: 'Price', assetPriceId: 7 })).toMatchObject({
      currency: null,
      assetPriceId: 7,
      unit: null,
      manualValue: null,
    });
    expect(assetFormToRequest({ ...values, valuation: 'Currency', currency: 'EUR' })).toMatchObject({
      currency: 'EUR',
      assetPriceId: null,
      unit: null,
      manualValue: null,
    });
  });

  it('elle değer boşsa null (değer bilinmiyor)', () => {
    expect(
      assetFormToRequest({ ...base, name: 'Yüzük', valuation: 'Manual', quantity: '1', manualValue: '' })
        .manualValue,
    ).toBeNull();
  });

  it('kayıttan form değerleri', () => {
    const form = assetToForm(
      asset({ valuation: 'Manual', currency: null, unit: 'Gram', quantity: 36.5, manualValue: 1200 }),
    );
    expect(form).toMatchObject({ quantity: '36,5', unit: 'Gram', manualValue: '1200,00', ownerPersonId: 10 });
    expect(decimalToInput(0.12346)).toBe('0,1235');
    expect(decimalToInput(null)).toBe('');
  });
});

describe('fiyat formu', () => {
  const price: AssetPrice = {
    id: 3,
    name: 'Cumhuriyet altını',
    unit: 'Piece',
    price: null,
    priceDate: null,
    marketSource: null,
    updatedAt: null,
    assetCount: 0,
    createdDate: '2026-12-01T10:00:00Z',
  };
  const manual = { mode: 'manual' as const, marketSource: null, name: 'Gümüş', unit: 'Gram' as const };

  it('fiyat tarihi bugünle başlar', () => {
    expect(assetPriceToForm(null, '2026-12-02')).toEqual({
      mode: 'manual',
      marketSource: null,
      name: '',
      unit: 'Piece',
      price: '',
      priceDate: '2026-12-02',
    });
    expect(assetPriceToForm({ ...price, price: 31500, priceDate: '2026-11-30' }, '2026-12-02')).toMatchObject({
      mode: 'manual',
      price: '31500',
      priceDate: '2026-11-30',
    });
  });

  it('otomatik kayıt: kaynak seçili, fiyat/tarih alanları boş başlar', () => {
    expect(
      assetPriceToForm(
        { ...price, marketSource: 'cumhuriyet-altini', price: 40100, priceDate: '2026-12-02' },
        '2026-12-02',
      ),
    ).toEqual({
      mode: 'auto',
      marketSource: 'cumhuriyet-altini',
      name: 'Cumhuriyet altını',
      unit: 'Piece',
      price: '',
      priceDate: '2026-12-02',
    });
  });

  it('kaynak seçimi birimi kilitler, ad boşsa kaynağın adıyla doldurur', () => {
    const empty = { ...assetPriceToForm(null, '2026-12-02'), mode: 'auto' as const };
    const source = { key: 'gram-altin', name: 'Gram altın (24 ayar)', unit: 'Gram' as const };
    expect(applyMarketSource(empty, source)).toMatchObject({
      marketSource: 'gram-altin',
      unit: 'Gram',
      name: 'Gram altın (24 ayar)',
    });
    expect(applyMarketSource({ ...empty, name: 'Annemin altını' }, source).name).toBe('Annemin altını');
  });

  it('ad zorunlu, fiyat girildiyse sıfırdan büyük, otomatikte kaynak zorunlu', () => {
    expect(validateAssetPrice({ ...manual, name: ' ', price: '', priceDate: '2026-12-02' })).toEqual({
      name: 'validation.required',
    });
    expect(validateAssetPrice({ ...manual, price: '0', priceDate: '2026-12-02' })).toEqual({
      price: 'validation.positive',
    });
    expect(
      validateAssetPrice({ ...manual, mode: 'auto', price: '0', priceDate: '2026-12-02' }),
    ).toEqual({ marketSource: 'validation.required' });
  });

  it('elle: fiyat yoksa tarih gönderilmez; otomatik: fiyat/tarih gönderilmez', () => {
    expect(assetPriceFormToRequest({ ...manual, price: '', priceDate: '2026-12-02' })).toEqual({
      name: 'Gümüş',
      unit: 'Gram',
      marketSource: null,
      price: null,
      priceDate: null,
    });
    expect(assetPriceFormToRequest({ ...manual, price: '38,125', priceDate: '2026-12-02' })).toEqual({
      name: 'Gümüş',
      unit: 'Gram',
      marketSource: null,
      price: 38.125,
      priceDate: '2026-12-02',
    });
    expect(
      assetPriceFormToRequest({
        ...manual,
        mode: 'auto',
        marketSource: 'gumus',
        price: '38,125',
        priceDate: '2026-12-02',
      }),
    ).toEqual({ name: 'Gümüş', unit: 'Gram', marketSource: 'gumus', price: null, priceDate: null });
  });

  it('güncelleme saati cihaz saatinde gg.aa.yyyy ss:dd', () => {
    expect(formatDateTime(new Date(2026, 11, 2, 9, 5).toISOString())).toBe('02.12.2026 09:05');
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime('geçersiz')).toBe('');
  });
});
