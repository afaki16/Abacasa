import { render, screen } from '@testing-library/react-native';

import MoreScreen from '@/app/(app)/(tabs)/more';
import type { User } from '@/features/auth/types';
import { MODULE_KEYS, type HouseholdModules } from '@/features/household/modules';
import { useAuthStore } from '@/stores/authStore';

import { AddSheet } from '../AddSheet';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
// Sekme kabı (hane barı, hane seçici) bu testin konusu değil.
jest.mock('@/features/shell/TabScreen', () => ({
  TabScreen: ({ children }: { children: unknown }) => children,
}));

/** Menüdeki bütün satırların okuma izinleri + ekleme izinleri. */
const ALL_PERMISSIONS = [
  'Budgets.Read',
  'Donations.Read',
  'Donations.Create',
  'DonationTargets.Read',
  'DonationFunds.Read',
  'Debts.Read',
  'Debts.Create',
  'Ledger.Read',
  'Vehicles.Read',
  'Vehicles.Update',
  'Properties.Read',
  'Assets.Read',
  'Household.Read',
  'Categories.Read',
  'People.Read',
  'PaymentMethods.Read',
  'ExchangeRates.Read',
  'Expenses.Create',
  'RecurringPayments.Read',
];

const setUser = (modules: Partial<HouseholdModules>) =>
  useAuthStore.setState({
    isUserVerified: true,
    user: {
      id: 1,
      roles: [],
      permissions: ALL_PERMISSIONS.map((name) => ({ name, fullPermission: name })),
      activeTenant: {
        id: 1,
        name: 'Test hane',
        role: 'Admin',
        modules: { ...Object.fromEntries(MODULE_KEYS.map((k) => [k, false])), ...modules },
      },
    } as unknown as User,
  });

const OPTIONAL_ITEMS = [
  'Aylık bütçe',
  'Bağışlar',
  'Bağış hedefleri',
  'Emanetler',
  'Borçlar',
  'Yıllık tablo',
  'Araçlar',
  'Mülkler',
  'Mal varlığı',
];

describe('Diğer menüsü', () => {
  it('yalnızca çekirdek açıkken isteğe bağlı modüller ve kurlar görünmez', async () => {
    setUser({});
    await render(<MoreScreen />);

    for (const label of OPTIONAL_ITEMS) expect(screen.queryByText(label)).toBeNull();
    expect(screen.queryByText('Döviz kurları')).toBeNull();
    expect(screen.queryByText('Kayıtlar')).toBeNull();
    expect(screen.getByText('Kategoriler')).toBeTruthy();
    expect(screen.getByText('Ödeme araçları')).toBeTruthy();
    expect(screen.getByText('Hane ve üyeler')).toBeTruthy();
  });

  it('açık modüllerin satırları görünür; kurlar borç ya da mal varlığıyla gelir', async () => {
    setUser({ vehicles: true, assets: true });
    await render(<MoreScreen />);

    expect(screen.getByText('Araçlar')).toBeTruthy();
    expect(screen.getByText('Mal varlığı')).toBeTruthy();
    expect(screen.getByText('Döviz kurları')).toBeTruthy();
    expect(screen.queryByText('Borçlar')).toBeNull();
    expect(screen.queryByText('Bağışlar')).toBeNull();
  });

  it('bağış ekleri bağışlar kapalıyken görünmez', async () => {
    setUser({ donationExtras: true });
    await render(<MoreScreen />);
    expect(screen.queryByText('Bağış hedefleri')).toBeNull();

    setUser({ donations: true, donationExtras: true });
    await render(<MoreScreen />);
    expect(screen.getByText('Bağışlar')).toBeTruthy();
    expect(screen.getByText('Bağış hedefleri')).toBeTruthy();
    expect(screen.getByText('Emanetler')).toBeTruthy();
  });

  it('bütün modüller açıkken tam liste', async () => {
    setUser(Object.fromEntries(MODULE_KEYS.map((k) => [k, true])));
    await render(<MoreScreen />);
    for (const label of OPTIONAL_ITEMS) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('Döviz kurları')).toBeTruthy();
  });
});

describe('Ekle sayfası', () => {
  it('kapalı modüllerin kayıt türleri listelenmez', async () => {
    setUser({});
    await render(<AddSheet visible onClose={jest.fn()} />);

    expect(screen.getByRole('button', { name: /Harcama/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sabit ödeme ödemesi' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Bağış' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Borç' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Araç işlemi' })).toBeNull();
  });

  it('açık modüllerin kayıt türleri listelenir', async () => {
    setUser({ donations: true, debts: true, vehicles: true });
    await render(<AddSheet visible onClose={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Bağış' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Borç' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Araç işlemi' })).toBeTruthy();
  });
});
