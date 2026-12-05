import type { IconName } from '@/components/ui';
import type { AssetKind } from '@/lib/domain/enums';

/** Kalem türü ikonu. */
export const ASSET_KIND_ICONS: Record<AssetKind, IconName> = {
  Cash: 'payments',
  Gold: 'workspace-premium',
  Silver: 'toll',
  Jewelry: 'diamond',
  Other: 'inventory-2',
};

export function assetKindIcon(kind: AssetKind | null | undefined): IconName {
  return (kind && ASSET_KIND_ICONS[kind]) || 'inventory-2';
}

/** Yetki adları (backend PermissionDto.Name). */
export const ASSET_PERMISSIONS = {
  READ: 'Assets.Read',
  CREATE: 'Assets.Create',
  UPDATE: 'Assets.Update',
  DELETE: 'Assets.Delete',
} as const;

export const ASSET_PRICE_PERMISSIONS = {
  READ: 'AssetPrices.Read',
  CREATE: 'AssetPrices.Create',
  UPDATE: 'AssetPrices.Update',
  DELETE: 'AssetPrices.Delete',
} as const;
