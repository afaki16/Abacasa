import { render, screen } from '@testing-library/react-native';

import { Text } from '@/components/ui';
import type { User } from '@/features/auth/types';
import { useAuthStore } from '@/stores/authStore';

import { RequireModule } from '../components/RequireModule';
import { getModules, isModuleEnabled, MODULE_KEYS, type HouseholdModules } from '../modules';

const userWith = (modules: Partial<HouseholdModules> | undefined): User =>
  ({
    id: 1,
    roles: [],
    permissions: [],
    activeTenant: modules ? { id: 1, name: 'Test hane', role: 'Admin', modules } : null,
  }) as unknown as User;

describe('isModuleEnabled', () => {
  it('hanesiz ya da eksik değer kapalı sayılır', () => {
    expect(isModuleEnabled(null, 'debts')).toBe(false);
    expect(isModuleEnabled(userWith(undefined), 'debts')).toBe(false);
    expect(isModuleEnabled(userWith({}), 'vehicles')).toBe(false);
    expect(isModuleEnabled(userWith({ vehicles: true }), 'vehicles')).toBe(true);
  });

  it('bağış ekleri yalnızca bağışlar açıkken açıktır', () => {
    expect(isModuleEnabled(userWith({ donationExtras: true }), 'donationExtras')).toBe(false);
    expect(isModuleEnabled(userWith({ donations: true, donationExtras: true }), 'donationExtras')).toBe(true);
  });

  it('getModules bütün anahtarları döner', () => {
    const modules = getModules(userWith({ assets: true }));
    expect(Object.keys(modules).sort()).toEqual([...MODULE_KEYS].sort());
    expect(modules.assets).toBe(true);
    expect(modules.debts).toBe(false);
  });
});

describe('RequireModule', () => {
  it('modül kapalıyken ekran yerine bilgi gösterir', async () => {
    useAuthStore.setState({ user: userWith({ debts: false }) });
    await render(
      <RequireModule module="vehicles">
        <Text>Test içerik</Text>
      </RequireModule>,
    );

    expect(screen.queryByText('Test içerik')).toBeNull();
    expect(screen.getByText('Araçlar kapalı')).toBeTruthy();
  });

  it('modül açıkken ekranı gösterir', async () => {
    useAuthStore.setState({ user: userWith({ vehicles: true }) });
    await render(
      <RequireModule module="vehicles">
        <Text>Test içerik</Text>
      </RequireModule>,
    );

    expect(screen.getByText('Test içerik')).toBeTruthy();
  });
});
