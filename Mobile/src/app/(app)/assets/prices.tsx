import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, SkeletonList, Text } from '@/components/ui';
import { makeStyles, Spacing, useColors } from '@/constants/theme';
import { formatDateTime, formatUnitPrice } from '@/features/assets/assetList';
import {
  AssetPriceSheet,
  type AssetPriceSheetTarget,
} from '@/features/assets/components/AssetPriceSheet';
import { ASSET_PRICE_PERMISSIONS } from '@/features/assets/constants';
import { useAssetPrices, useDeleteAssetPrice } from '@/features/assets/hooks';
import type { AssetPrice } from '@/features/assets/types';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import {
  DefinitionRow,
  HeaderTextAction,
  IconTile,
} from '@/features/categories/components/DefinitionKit';
import { RequireModule } from '@/features/household/components/RequireModule';
import { enumLabel } from '@/lib/domain/enums';
import { formatDisplayDate } from '@/lib/format/period';
import { plural } from '@/lib/i18n';
import { toast } from '@/stores/toastStore';

/**
 * Varlık fiyatları: hanenin elle girdiği 1 birimin TL fiyatı (ör. Cumhuriyet altını adet, gümüş gram).
 * "Fiyat listesi" değerlemeli kalemler bu fiyatla hesaplanır. Bağlı kalemi olan fiyat silinemez (409).
 */
export default function AssetPricesScreen() {
  return (
    <RequireModule module="assets">
      <RequirePermission permission={ASSET_PRICE_PERMISSIONS.READ}>
        <AssetPrices />
      </RequirePermission>
    </RequireModule>
  );
}

function AssetPrices() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const prices = useAssetPrices();
  const remove = useDeleteAssetPrice();
  const canCreate = useHasPermission(ASSET_PRICE_PERMISSIONS.CREATE);
  const canUpdate = useHasPermission(ASSET_PRICE_PERMISSIONS.UPDATE);
  const [target, setTarget] = useState<AssetPriceSheetTarget | null>(null);
  const [toDelete, setToDelete] = useState<AssetPrice | null>(null);
  const items = prices.data ?? [];

  const confirmDelete = () => {
    if (!toDelete) return;
    remove.mutate(toDelete.id, {
      onSuccess: () => {
        setToDelete(null);
        toast.success(t('assets.prices.deleted'));
      },
      onError: (e) => {
        setToDelete(null);
        toast.error(e.message);
      },
    });
  };

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: t('assets.prices.title'),
          headerRight: canCreate
            ? () => (
                <HeaderTextAction label={t('common.add')} onPress={() => setTarget({ mode: 'new' })} />
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={prices.isRefetching}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.background}
            onRefresh={() => void prices.refetch()}
          />
        }
      >
        <Text variant="caption" muted style={styles.note}>
          {t('assets.prices.hint')} {t('assets.prices.autoHint')}
        </Text>
        {prices.isPending ? (
          <SkeletonList card rows={3} />
        ) : prices.isError ? (
          <ErrorState
            title={t('common.error')}
            message={prices.error.message}
            actionLabel={t('common.retry')}
            onAction={() => void prices.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="sell"
            title={t('assets.prices.emptyTitle')}
            message={t('assets.prices.emptyMessage')}
            actionLabel={canCreate ? t('assets.prices.add') : undefined}
            actionIcon="add"
            onAction={canCreate ? () => setTarget({ mode: 'new' }) : undefined}
          />
        ) : (
          <Card padded={false}>
            {items.map((p, i) => {
              const auto = !!p.marketSource;
              const amount =
                p.price === null
                  ? t('assets.noPrice')
                  : t('assets.prices.perUnit', {
                      price: formatUnitPrice(p.price),
                      unit: enumLabel('assetUnit', p.unit),
                    });
              const subtitle = [
                auto ? formatDateTime(p.updatedAt) : p.priceDate ? formatDisplayDate(p.priceDate) : null,
                p.assetCount > 0
                  ? plural('assets.prices.assetCount', p.assetCount, { count: p.assetCount })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <DefinitionRow
                  key={p.id}
                  divider={i > 0}
                  leading={<IconTile icon={auto ? 'autorenew' : 'sell'} />}
                  title={p.name}
                  subtitle={subtitle || null}
                  accessibilityLabel={[
                    p.name,
                    auto ? t('assets.prices.autoBadge') : null,
                    subtitle,
                    amount,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  trailing={
                    <View style={styles.trailing}>
                      <Text variant="bodyStrong" tabular numberOfLines={1}>
                        {amount}
                      </Text>
                      {auto ? <Badge label={t('assets.prices.autoBadge')} variant="info" /> : null}
                    </View>
                  }
                  onPress={canUpdate ? () => setTarget({ mode: 'edit', price: p }) : undefined}
                />
              );
            })}
          </Card>
        )}
      </ScrollView>

      <AssetPriceSheet
        target={target}
        onClose={() => setTarget(null)}
        onDelete={(p) => {
          setTarget(null);
          setToDelete(p);
        }}
      />
      <ConfirmDialog
        visible={!!toDelete}
        title={t('assets.prices.deleteTitle')}
        message={toDelete ? t('assets.prices.deleteMessage', { name: toDelete.name }) : undefined}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { flex: 1, backgroundColor: c.background },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  note: { paddingHorizontal: Spacing.xs, fontSize: 13, lineHeight: 20 },
  trailing: { alignItems: 'flex-end', gap: Spacing.xs, maxWidth: '50%' },
}));
