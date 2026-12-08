import { fireEvent, render, screen } from '@testing-library/react-native';

import HouseholdSettingsScreen from '@/app/(app)/household/settings';
import type { User } from '@/features/auth/types';
import { useAuthStore } from '@/stores/authStore';

import { MODULE_KEYS, type HouseholdModules } from '../modules';

jest.mock('expo-router', () => ({
  router: { dismissAll: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('@/lib/files/useFileDownload', () => ({
  useFileDownload: () => ({ mutate: jest.fn(), isPending: false }),
}));
jest.mock('../components/DeleteHouseholdDialog', () => ({ DeleteHouseholdDialog: () => null }));

const mockModulesMutate = jest.fn();
jest.mock('../hooks', () => ({
  useHousehold: () => ({ data: { id: 1, name: 'Test hane', createdDate: '', memberCount: 1 } }),
  useHouseholdMembers: () => ({ data: [], isPending: false }),
  useLeaveHousehold: () => ({ mutate: jest.fn(), isPending: false }),
  useUpdateHouseholdModules: () => ({
    mutate: mockModulesMutate,
    isPending: false,
    variables: undefined,
  }),
}));

const setUser = (permissions: string[], modules: Partial<HouseholdModules>) =>
  useAuthStore.setState({
    isUserVerified: true,
    user: {
      id: 1,
      roles: [],
      permissions: permissions.map((name) => ({ name, fullPermission: name })),
      activeTenant: {
        id: 1,
        name: 'Test hane',
        role: 'Admin',
        modules: { ...Object.fromEntries(MODULE_KEYS.map((k) => [k, false])), ...modules },
      },
    } as unknown as User,
  });

describe('Hane ayarları · Modüller', () => {
  beforeEach(() => mockModulesMutate.mockClear());

  it('her isteğe bağlı modül için anahtar; açınca yalnızca değişen alan gönderilir', async () => {
    setUser(['Household.Read', 'Household.Update'], {});
    await render(<HouseholdSettingsScreen />);

    for (const name of ['Borçlar', 'Bağışlar', 'Bütçeler', 'Yıllık tablo', 'Araçlar', 'Mülkler', 'Mal varlığı']) {
      expect(screen.getByLabelText(name)).toBeTruthy();
    }

    await fireEvent(screen.getByLabelText('Araçlar'), 'valueChange', true);
    expect(mockModulesMutate).toHaveBeenCalledTimes(1);
    expect(mockModulesMutate.mock.calls[0][0]).toEqual({ vehicles: true });
  });

  it('bağış ekleri bağışlar kapalıyken seçilemez', async () => {
    setUser(['Household.Read', 'Household.Update'], {});
    await render(<HouseholdSettingsScreen />);

    const extras = screen.getByLabelText('Bağış hedefleri ve emanetler');
    expect(extras.props.disabled).toBe(true);
  });

  it('bağışlar açıkken bağış ekleri açılabilir', async () => {
    setUser(['Household.Read', 'Household.Update'], { donations: true });
    await render(<HouseholdSettingsScreen />);

    await fireEvent(screen.getByLabelText('Bağış hedefleri ve emanetler'), 'valueChange', true);
    expect(mockModulesMutate.mock.calls[0][0]).toEqual({ donationExtras: true });
  });

  it('haneyi güncelleme izni yoksa modüller görünmez', async () => {
    setUser(['Household.Read'], {});
    await render(<HouseholdSettingsScreen />);

    expect(screen.queryByText('Modüller')).toBeNull();
    expect(screen.queryByLabelText('Araçlar')).toBeNull();
  });
});
