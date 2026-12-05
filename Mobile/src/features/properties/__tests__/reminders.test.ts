import {
  buildPropertyObligationRequest,
  currentPropertyObligationIds,
  filterPropertyObligations,
  propertyBadge,
  propertyObligationDue,
  showPropertyPicker,
} from '../reminders';
import type { PropertyObligation, PropertyObligationFormValues } from '../types';

const ob = (
  partial: Partial<PropertyObligation> &
    Pick<PropertyObligation, 'id' | 'type' | 'date' | 'validUntil'>,
): PropertyObligation => ({
  propertyId: 1,
  amount: null,
  note: null,
  expenseId: null,
  hasExpense: false,
  createdDate: '2026-01-01T00:00:00Z',
  ...partial,
});

const TODAY = '2026-11-08';

describe('propertyBadge', () => {
  it('pasif mülkte hatırlatma yok', () => {
    expect(
      propertyBadge(
        { isActive: false, current: [{ type: 'Dask', validUntil: '2026-11-01', lastAmount: null }] },
        TODAY,
      ),
    ).toEqual({ kind: 'inactive' });
  });

  it('güncel kaydı yoksa (ya da yalnızca diğer gider varsa) none', () => {
    expect(propertyBadge({ isActive: true, current: [] }, TODAY)).toEqual({ kind: 'none' });
    expect(
      propertyBadge(
        { isActive: true, current: [{ type: 'Other', validUntil: '2026-11-01', lastAmount: 100 }] },
        TODAY,
      ),
    ).toEqual({ kind: 'none' });
  });

  it('en yakın geçerlilik sonu pencere içindeyse due, geçmişse gecikmiş', () => {
    expect(
      propertyBadge(
        {
          isActive: true,
          current: [
            { type: 'HomeInsurance', validUntil: '2027-05-01', lastAmount: null },
            { type: 'Dask', validUntil: '2026-11-18', lastAmount: 900 },
          ],
        },
        TODAY,
      ),
    ).toEqual({ kind: 'due', type: 'Dask', daysLeft: 10, tone: 'pending' });
    expect(
      propertyBadge(
        { isActive: true, current: [{ type: 'LeaseContract', validUntil: '2026-11-05', lastAmount: null }] },
        TODAY,
      ),
    ).toEqual({ kind: 'due', type: 'LeaseContract', daysLeft: -3, tone: 'overdue' });
  });

  it('pencere dışındaysa next', () => {
    expect(
      propertyBadge(
        { isActive: true, current: [{ type: 'Dask', validUntil: '2027-03-01', lastAmount: null }] },
        TODAY,
      ),
    ).toEqual({ kind: 'next', type: 'Dask', validUntil: '2027-03-01' });
  });
});

describe('currentPropertyObligationIds', () => {
  it('her türde geçerlilik sonu en geç olan; diğer gider hariç', () => {
    const ids = currentPropertyObligationIds([
      ob({ id: 1, type: 'Dask', date: '2025-01-10', validUntil: '2026-01-10' }),
      ob({ id: 2, type: 'Dask', date: '2026-01-10', validUntil: '2027-01-10' }),
      ob({ id: 3, type: 'HomeInsurance', date: '2026-02-01', validUntil: '2027-02-01' }),
      ob({ id: 4, type: 'HomeInsurance', date: '2026-03-01', validUntil: '2027-02-01' }),
      ob({ id: 5, type: 'Other', date: '2026-10-01', validUntil: '2026-10-01' }),
    ]);
    expect([...ids].sort()).toEqual([2, 4]);
  });
});

describe('propertyObligationDue', () => {
  it('yalnızca güncel ve aktif kayıtta, pencere içindeyse', () => {
    expect(propertyObligationDue({ validUntil: '2026-11-20' }, true, true, TODAY)).toEqual({
      daysLeft: 12,
      tone: 'pending',
    });
    expect(propertyObligationDue({ validUntil: '2026-11-20' }, false, true, TODAY)).toBeNull();
    expect(propertyObligationDue({ validUntil: '2026-11-20' }, true, false, TODAY)).toBeNull();
    expect(propertyObligationDue({ validUntil: '2027-11-20' }, true, true, TODAY)).toBeNull();
  });
});

describe('filterPropertyObligations', () => {
  it('tür filtresi ve tarihe göre yeniden eskiye', () => {
    const list = [
      ob({ id: 1, type: 'Dask', date: '2025-01-10', validUntil: '2026-01-10' }),
      ob({ id: 2, type: 'Other', date: '2026-05-01', validUntil: '2026-05-01' }),
      ob({ id: 3, type: 'Dask', date: '2026-01-10', validUntil: '2027-01-10' }),
    ];
    expect(filterPropertyObligations(list, null).map((o) => o.id)).toEqual([2, 3, 1]);
    expect(filterPropertyObligations(list, 'Dask').map((o) => o.id)).toEqual([3, 1]);
  });
});

describe('buildPropertyObligationRequest', () => {
  const form: PropertyObligationFormValues = {
    type: 'Dask',
    date: '2026-11-08',
    validUntil: '2027-11-08',
    amount: 950,
    note: '  ',
    createExpense: true,
    categoryId: 3,
    paymentMethodId: 4,
  };

  it('harcama oluşturulacaksa kategori ve ödeme aracı gönderilir; boş not gönderilmez', () => {
    expect(buildPropertyObligationRequest(form)).toEqual({
      type: 'Dask',
      date: '2026-11-08',
      validUntil: '2027-11-08',
      amount: 950,
      note: undefined,
      createExpense: true,
      categoryId: 3,
      paymentMethodId: 4,
    });
  });

  it('bağlı harcaması olan işlemde createExpense gönderilmez', () => {
    expect(buildPropertyObligationRequest(form, { hasExpense: true })).toMatchObject({
      createExpense: false,
      categoryId: undefined,
      paymentMethodId: undefined,
    });
  });

  it('diğer giderde geçerlilik sonu işlem tarihidir', () => {
    expect(
      buildPropertyObligationRequest({ ...form, type: 'Other', note: 'Aidat', createExpense: false }),
    ).toMatchObject({ type: 'Other', validUntil: '2026-11-08', note: 'Aidat', createExpense: false });
  });
});

describe('showPropertyPicker', () => {
  it('izin ve en az bir mülk (ya da mevcut bağ) gerekir', () => {
    expect(showPropertyPicker(false, 3, null)).toBe(false);
    expect(showPropertyPicker(true, 0, null)).toBe(false);
    expect(showPropertyPicker(true, 0, 7)).toBe(true);
    expect(showPropertyPicker(true, 2, undefined)).toBe(true);
  });
});
