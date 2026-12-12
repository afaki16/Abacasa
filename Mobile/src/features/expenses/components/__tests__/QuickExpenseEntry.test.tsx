import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { QuickExpenseEntry } from '../QuickExpenseEntry';

const mockCreate = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({ router: { replace: (...args: unknown[]) => mockReplace(...args) } }));
jest.mock('@/features/categories/hooks', () => ({
  useCategoryOptions: () => ({
    data: [
      { id: 3, name: 'Market', createdDate: '' },
      { id: 4, name: 'PiliçBox', createdDate: '' },
    ],
    isError: false,
  }),
}));
jest.mock('@/features/paymentMethods/hooks', () => ({
  usePaymentMethodOptions: () => ({
    data: [
      { id: 10, name: 'Bonus', type: 'CreditCard', bank: null, ownerPersonId: null, ownerPersonName: null, statementDay: 15, isActive: true, createdDate: '' },
      { id: 11, name: 'Nakit', type: 'Cash', bank: null, ownerPersonId: null, ownerPersonName: null, statementDay: null, isActive: true, createdDate: '' },
      { id: 12, name: 'Eski kart', type: 'Cash', bank: null, ownerPersonId: null, ownerPersonName: null, statementDay: null, isActive: false, createdDate: '' },
    ],
    isError: false,
  }),
}));
jest.mock('@/features/people/hooks', () => ({
  usePersonOptions: () => ({ data: [{ id: 2, name: 'Ayşe', relation: null, createdDate: '' }], isError: false }),
}));
jest.mock('@/features/properties/hooks', () => ({
  usePropertyOptions: () => ({ data: [], isError: false }),
}));
jest.mock('../../hooks', () => ({
  useCreateExpense: () => ({ mutateAsync: mockCreate }),
  useExpenseEntryHints: () => ({
    data: {
      descriptions: [
        { description: 'Ekmek', categoryId: 3, paymentMethodId: 11, ownerPersonId: 2, propertyId: null, lastAmount: 20, lastDate: '2026-12-01', count: 8 },
      ],
      categories: [{ categoryId: 4, paymentMethodId: 10, ownerPersonId: null, propertyId: null }],
    },
  }),
}));

beforeEach(() => {
  mockCreate.mockReset();
  mockReplace.mockReset();
});

describe('QuickExpenseEntry', () => {
  it('eksik alanları işaretler; istek gönderilmez', async () => {
    await render(<QuickExpenseEntry />);

    await fireEvent.press(screen.getByRole('button', { name: 'Kaydet' }));

    expect(await screen.findByText('Sıfırdan büyük olmalı')).toBeTruthy();
    expect(screen.getByText('Kategori seçmelisin.')).toBeTruthy();
    expect(screen.getByText('Ödeme aracı seçmelisin.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('açıklama önerisi alanları doldurur; kaydedince ekran açık kalır, ödeme aracı ve kişi korunur', async () => {
    mockCreate.mockResolvedValue({ id: 51, amount: 1080, description: 'Ekmek', categoryName: 'Market' });
    await render(<QuickExpenseEntry />);

    await fireEvent.changeText(screen.getByLabelText('Tutar'), '1.080,00');
    await fireEvent.changeText(screen.getByLabelText('Açıklama'), 'ekm');
    await fireEvent.press(screen.getByRole('button', { name: /^Ekmek · Market/ }));

    expect(screen.getByRole('button', { name: 'Kategori: Market' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ödeme aracı: Nakit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kişi: Ayşe' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(screen.getByText('Bu oturumda eklenenler')).toBeTruthy());
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1080, description: 'Ekmek', categoryId: 3, paymentMethodId: 11, ownerPersonId: 2, propertyId: null }),
    );
    expect(screen.getByText(/Ekmek ·/)).toBeTruthy();
    // Tutar, açıklama, kategori temizlenir; ödeme aracı ve kişi kalır.
    expect(screen.getByLabelText('Tutar').props.value).toBe('');
    expect(screen.getByLabelText('Açıklama').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Kategori: Seç' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ödeme aracı: Nakit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kişi: Ayşe' })).toBeTruthy();
  });

  it('kategori önerisi açıklamayı boş bırakır, kategori ipucunun ödeme aracını uygular; çift gönderim olmaz', async () => {
    let resolve: (v: unknown) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((r) => (resolve = r)));
    await render(<QuickExpenseEntry />);

    await fireEvent.changeText(screen.getByLabelText('Tutar'), '710');
    await fireEvent.changeText(screen.getByLabelText('Açıklama'), 'pil');
    await fireEvent.press(screen.getByRole('button', { name: 'PiliçBox · Kategori' }));

    expect(screen.getByLabelText('Açıklama').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Kategori: PiliçBox' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ödeme aracı: Bonus' })).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Kaydet' });
    await fireEvent.press(save);
    await fireEvent.press(save);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 710, description: null, categoryId: 4, paymentMethodId: 10, ownerPersonId: null }),
    );
    resolve({ id: 52, amount: 710, description: null, categoryName: 'PiliçBox' });
    expect(await screen.findByText(/PiliçBox ·/)).toBeTruthy();
  });

  it('Ayrıntılı form o anki değerleri taşır', async () => {
    await render(<QuickExpenseEntry />);

    await fireEvent.changeText(screen.getByLabelText('Tutar'), '45,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Ayrıntılı form' }));

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/expenses/new',
      params: expect.objectContaining({ amount: '45.5' }),
    });
  });
});
