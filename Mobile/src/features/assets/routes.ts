// Mal varlığı route'ları (bkz. properties/routes.ts: yazılı route tipleri üretilene kadar Href'e çevrim tek noktada).

import type { Href } from 'expo-router';

export const assetRoutes = {
  index: '/assets' as Href,
  new: '/assets/new' as Href,
  edit: (id: number) => `/assets/${id}` as Href,
  prices: '/assets/prices' as Href,
};
