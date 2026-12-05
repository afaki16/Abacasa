// Mülk route'ları (bkz. vehicles/routes.ts: yazılı route tipleri üretilene kadar Href'e çevrim tek noktada).

import type { Href } from 'expo-router';

export const propertyRoutes = {
  index: '/properties' as Href,
  new: '/properties/new' as Href,
  detail: (id: number) => `/properties/${id}` as Href,
  edit: (id: number) => `/properties/${id}/edit` as Href,
  newObligation: (propertyId: number) => `/properties/${propertyId}/obligations/new` as Href,
  obligation: (propertyId: number, obligationId: number) =>
    `/properties/${propertyId}/obligations/${obligationId}` as Href,
};
