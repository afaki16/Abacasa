import type { HouseholdModuleName, NavigationItem } from '~/types'

/**
 * Yan menü (Abacasa web tasarımı). İkon adları Material Symbols (AbIcon) adlarıdır.
 * Çocuklu öğe tek satır olarak görünür: ilk izinli çocuğa gider, çocuklardan biri açıkken etkin olur.
 * Sayfa route'u izin adının kebab-case hali olduğundan sayfalar birleştirilmez; Tanımlar sekmeleri
 * ayrı sayfaları bağlar (DefinitionTabs).
 */
export const mainNavigation: NavigationItem[] = [
  { title: 'sidebar.menu.dashboard', icon: 'space_dashboard', to: '/dashboard' },
  { title: 'sidebar.menu.expenses', icon: 'receipt_long', to: '/expenses', permission: 'Expenses.Read' },
  { title: 'sidebar.menu.recurringPayments', icon: 'event_repeat', to: '/recurring-payments', permission: 'RecurringPayments.Read' },
  {
    title: 'sidebar.menu.donations',
    icon: 'volunteer_activism',
    module: 'donations',
    children: [
      { title: 'sidebar.menu.donations', icon: 'volunteer_activism', to: '/donations', permission: 'Donations.Read', module: 'donations' },
      { title: 'sidebar.menu.donationTargets', icon: 'volunteer_activism', to: '/donation-targets', permission: 'DonationTargets.Read', module: 'donationExtras' },
      { title: 'sidebar.menu.donationFunds', icon: 'volunteer_activism', to: '/donation-funds', permission: 'DonationFunds.Read', module: 'donationExtras' }
    ]
  },
  { title: 'sidebar.menu.debts', icon: 'account_balance_wallet', to: '/debts', permission: 'Debts.Read', module: 'debts' },
  { title: 'sidebar.menu.budgets', icon: 'savings', to: '/budgets', permission: 'Budgets.Read', module: 'budgets' },
  { title: 'sidebar.menu.ledger', icon: 'table_chart', to: '/ledger', permission: 'Ledger.Read', module: 'ledger' },
  { title: 'sidebar.menu.vehicles', icon: 'directions_car', to: '/vehicles', permission: 'Vehicles.Read', module: 'vehicles' },
  { title: 'sidebar.menu.properties', icon: 'home_work', to: '/properties', permission: 'Properties.Read', module: 'properties' },
  { title: 'sidebar.menu.assets', icon: 'monetization_on', to: '/assets', permission: 'Assets.Read', module: 'assets' },
  {
    title: 'sidebar.menu.definitions',
    icon: 'tune',
    children: [
      { title: 'sidebar.menu.categories', icon: 'tune', to: '/categories', permission: 'Categories.Read' },
      { title: 'sidebar.menu.people', icon: 'tune', to: '/people', permission: 'People.Read' },
      { title: 'sidebar.menu.paymentMethods', icon: 'tune', to: '/payment-methods', permission: 'PaymentMethods.Read' },
      { title: 'sidebar.menu.exchangeRates', icon: 'tune', to: '/exchange-rates', permission: 'ExchangeRates.Read', anyModule: ['debts', 'assets'] }
    ]
  }
]

/** Sistem yönetimi (yalnızca yetkisi olanlar görür) */
export const systemNavigation: NavigationItem[] = [
  { title: 'sidebar.menu.users', icon: 'manage_accounts', to: '/users', permission: 'Users.Read' },
  { title: 'sidebar.menu.tenants', icon: 'domain', to: '/tenants', roles: ['SuperAdmin'] },
  { title: 'sidebar.menu.roles', icon: 'admin_panel_settings', to: '/roles', permission: 'Roles.Read' },
  { title: 'sidebar.menu.permissions', icon: 'key', to: '/permissions', permission: 'Permissions.Read' }
]

export const bottomNavigation: NavigationItem[] = [
  { title: 'sidebar.menu.household', icon: 'group', to: '/household', permission: 'Household.Read' },
  { title: 'sidebar.menu.settings', icon: 'settings', to: '/settings' }
]

/** Tanımlar sekmeleri (sayfaların üstünde) */
export const definitionTabs = mainNavigation.find((i) => i.title === 'sidebar.menu.definitions')!.children!

export const filterNavigationByPermissions = (
  items: NavigationItem[],
  hasPermission: (permission: string) => boolean,
  hasRole: (role: string) => boolean,
  hasModule: (module: HouseholdModuleName) => boolean = () => true
): NavigationItem[] => {
  return items
    .map((item): NavigationItem | null => {
      if (item.permission && !hasPermission(item.permission)) return null
      // Kapalı modülün öğesi gizlenir
      if (item.module && !hasModule(item.module)) return null
      if (item.anyModule && !item.anyModule.some((m) => hasModule(m))) return null
      if (item.roles && !item.roles.some((role) => hasRole(role))) return null
      if (item.children) {
        const filteredChildren = filterNavigationByPermissions(item.children, hasPermission, hasRole, hasModule)
        if (filteredChildren.length === 0) return null
        return { ...item, children: filteredChildren }
      }
      return { ...item }
    })
    .filter((item): item is NavigationItem => item !== null)
}
