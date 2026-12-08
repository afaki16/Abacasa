import { FlashList } from '@shopify/flash-list';
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { makeStyles, Spacing, useColors } from '@/constants/theme';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import { HeaderTextAction } from '@/features/categories/components/DefinitionKit';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyCard } from '@/features/properties/components/PropertyCard';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import { usePropertiesInfinite } from '@/features/properties/hooks';
import { propertyRoutes } from '@/features/properties/routes';
import { flattenPages } from '@/lib/api';
import { todayIso } from '@/lib/format/period';

/** Mülkler: kart listesi, en yakın hatırlatma rozeti (hiçbir toplama girmez). */
export default function PropertiesScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.READ}>
        <Properties />
      </RequirePermission>
    </RequireModule>
  );
}

function Properties() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const canCreate = useHasPermission(PROPERTY_PERMISSIONS.CREATE);
  const query = usePropertiesInfinite({});
  const properties = flattenPages(query.data?.pages);
  const today = todayIso();

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: t('properties.title'),
          headerRight: canCreate
            ? () => (
                <HeaderTextAction
                  label={t('common.add')}
                  onPress={() => router.push(propertyRoutes.new)}
                />
              )
            : undefined,
        }}
      />
      {query.isPending ? (
        <View style={styles.list}>
          <SkeletonList rows={3} />
        </View>
      ) : query.isError && properties.length === 0 ? (
        <ErrorState
          title={t('common.error')}
          message={query.error.message}
          actionLabel={t('common.retry')}
          onAction={() => void query.refetch()}
        />
      ) : (
        <FlashList
          data={properties}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.background}
              onRefresh={() => void query.refetch()}
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <EmptyState
              icon="home-work"
              title={t('properties.emptyTitle')}
              message={t('properties.emptyMessage')}
              actionLabel={canCreate ? t('properties.add') : undefined}
              actionIcon="add"
              onAction={canCreate ? () => router.push(propertyRoutes.new) : undefined}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={colors.primary} />
            ) : null
          }
          renderItem={({ item }) => (
            <PropertyCard
              property={item}
              today={today}
              onPress={() => router.push(propertyRoutes.detail(item.id))}
            />
          )}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { flex: 1, backgroundColor: c.background },
  list: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xxl },
  separator: { height: 10 },
  footer: { marginVertical: Spacing.lg },
}));
