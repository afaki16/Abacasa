import type { IconName } from '@/components/ui';
import type { PropertyType } from '@/lib/domain/enums';

/** Mülk türü ikonu; tür gelmezse konut. */
export const PROPERTY_TYPE_ICONS: Record<PropertyType, IconName> = {
  Residence: 'home',
  Commercial: 'storefront',
  Land: 'landscape',
  SummerHouse: 'beach-access',
  Other: 'apartment',
};

export function propertyTypeIcon(type: PropertyType | null | undefined): IconName {
  return (type && PROPERTY_TYPE_ICONS[type]) || 'home';
}

/** Yetki adları (backend PermissionDto.Name). İşlem ekleme/düzenleme/silme Properties.Update ister. */
export const PROPERTY_PERMISSIONS = {
  READ: 'Properties.Read',
  CREATE: 'Properties.Create',
  UPDATE: 'Properties.Update',
  DELETE: 'Properties.Delete',
} as const;
