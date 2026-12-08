import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';

import { Chip, EmptyState, ErrorState, Skeleton, SkeletonList, Text } from '@/components/ui';
import { makeStyles, Radius, Spacing, useColors } from '@/constants/theme';
import { assetListRows, ownerChips } from '@/features/assets/assetList';
import { AssetRow } from '@/features/assets/components/AssetRow';
import { AssetSummaryCard } from '@/features/assets/components/AssetSummaryCard';
import { ASSET_PERMISSIONS, ASSET_PRICE_PERMISSIONS } from '@/features/assets/constants';
import { useAssetsInfinite, useAssetSummary } from '@/features/assets/hooks';
import { assetRoutes } from '@/features/assets/routes';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import { HeaderTextAction } from '@/features/categories/components/DefinitionKit';
import { RequireModule } from '@/features/household/components/RequireModule';
import { flattenPages } from '@/lib/api';
import { formatMoney } from '@/lib/format/money';

/**
 * Mal varlığı: toplam servet (TL), kişi çipleri (hane ortak en sonda), sahibe göre gruplu kalemler.
 * Hiçbir harcama / özet toplamına girmez.
 */
export default function AssetsScreen() {
  return (
    <RequireModule module="assets">
      <RequirePermission permission={ASSET_PERMISSIONS.READ}>
        <Assets />
      </RequirePermission>
    </RequireModule>
  );
}

function Assets() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const canCreate = useHasPermission(ASSET_PERMISSIONS.CREATE);
  const canUpdate = useHasPermission(ASSET_PERMISSIONS.UPDATE);
  const canReadPrices = useHasPermission(ASSET_PRICE_PERMISSIONS.READ);
  // undefined: tümü; 0: hane ortak; diğer: kişi.
  const [owner, setOwner] = useState<number | undefined>(undefined);
  const summary = useAssetSummary();
  const query = useAssetsInfinite({ ownerPersonId: owner });
  const assets = flattenPages(query.data?.pages);
  const rows = assetListRows(assets);
  const chips = ownerChips(summary.data);
  const selected = owner === undefined ? undefined : chips.find((c) => c.value === owner);

  const header = (
    <View style={styles.header}>
      {summary.isPending ? (
        <Skeleton height={112} radius={Radius.lg} />
      ) : summary.isError ? (
        <ErrorState
          title={t('common.error')}
          message={summary.error.message}
          actionLabel={t('common.retry')}
          onAction={() => void summary.refetch()}
        />
      ) : (
        <AssetSummaryCard
          title={selected ? t('assets.summary.personTotal', { name: selected.label }) : t('assets.summary.total')}
          totalInTry={selected ? selected.totalInTry : summary.data.totalInTry}
          count={selected ? selected.count : summary.data.count}
          missingValueCount={selected ? selected.missingValueCount : summary.data.missingValueCount}
        />
      )}
      {chips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          <Chip
            label={t('assets.filterAll')}
            selected={owner === undefined}
            onPress={() => setOwner(undefined)}
          />
          {chips.map((c) => (
            <Chip
              key={c.value}
              label={`${c.label} · ${formatMoney(c.totalInTry)}`}
              selected={owner === c.value}
              onPress={() => setOwner(c.value)}
            />
          ))}
        </ScrollView>
      ) : null}
      {canReadPrices ? (
        <View style={styles.links}>
          <Chip
            icon="sell"
            label={t('assets.prices.title')}
            onPress={() => router.push(assetRoutes.prices)}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: t('assets.title'),
          headerRight: canCreate
            ? () => (
                <HeaderTextAction label={t('common.add')} onPress={() => router.push(assetRoutes.new)} />
              )
            : undefined,
        }}
      />
      {query.isPending ? (
        <View style={styles.padded}>
          <SkeletonList card rows={3} />
        </View>
      ) : query.isError && assets.length === 0 ? (
        <View style={styles.padded}>
          <ErrorState
            title={t('common.error')}
            message={query.error.message}
            actionLabel={t('common.retry')}
            onAction={() => void query.refetch()}
          />
        </View>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(r) => r.key}
          getItemType={(r) => r.type}
          contentContainerStyle={styles.list}
          ListHeaderComponent={header}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={(query.isRefetching && !query.isFetchingNextPage) || summary.isRefetching}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.background}
              onRefresh={() => {
                void query.refetch();
                void summary.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="account-balance"
              title={owner === undefined ? t('assets.emptyTitle') : t('assets.emptyFiltered')}
              message={owner === undefined ? t('assets.emptyMessage') : undefined}
              actionLabel={canCreate && owner === undefined ? t('assets.add') : undefined}
              actionIcon="add"
              onAction={canCreate && owner === undefined ? () => router.push(assetRoutes.new) : undefined}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={colors.primary} />
            ) : null
          }
          renderItem={({ item }) =>
            item.type === 'header' ? (
              <Text variant="section" accessibilityRole="header" style={styles.owner}>
                {item.name}
              </Text>
            ) : (
              <AssetRow
                asset={item.asset}
                first={item.first}
                last={item.last}
                onPress={canUpdate ? () => router.push(assetRoutes.edit(item.asset.id)) : undefined}
              />
            )
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { flex: 1, backgroundColor: c.background },
  padded: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs },
  list: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xxl },
  header: { gap: Spacing.md, paddingBottom: Spacing.xs },
  filters: { flexDirection: 'row', gap: Spacing.sm },
  links: { flexDirection: 'row' },
  owner: { paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  footer: { marginVertical: Spacing.lg },
}));
