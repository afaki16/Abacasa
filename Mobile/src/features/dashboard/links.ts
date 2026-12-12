// Özet ve Harcamalar ekranlarının gittiği yollar. Bazıları başka ekran gruplarının route'larıdır;
// yazılı route tipleri (.expo/types) Metro başlayınca yenilenir, o zamana kadar Href'e çevrilir.

import { router, type Href } from 'expo-router';

export const ROUTES = {
  recurring: '/recurring',
  budgets: '/budgets',
  debts: '/debts',
  vehicles: '/vehicles',
  properties: '/properties',
  property: (id: number) => `/properties/${id}`,
  exchangeRates: '/exchange-rates',
  donations: '/donations',
  expenses: '/expenses',
  newExpense: '/expenses/new',
  /** Harcama eklemenin giriş noktası: hızlı giriş (oradan "Ayrıntılı form" newExpense'e geçer). */
  quickExpense: '/expenses/quick',
  voiceExpense: '/expenses/voice',
  byCategory: '/expenses/by-category',
  editExpense: (id: number) => `/expenses/${id}`,
} as const;

export function go(path: string): void {
  router.push(path as Href);
}
