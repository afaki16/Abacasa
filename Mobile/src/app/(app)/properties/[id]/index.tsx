import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  SkeletonList,
  StateView,
  Text,
} from '@/components/ui';
import { FontFamily, makeStyles, Radius, Spacing, useColors } from '@/constants/theme';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import { HeaderTextAction } from '@/features/categories/components/DefinitionKit';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyObligationRow } from '@/features/properties/components/PropertyObligationRow';
import { PropertyYearSummarySection } from '@/features/properties/components/PropertyYearSummarySection';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import { useProperty, usePropertyObligations } from '@/features/properties/hooks';
import {
  currentPropertyObligationIds,
  filterPropertyObligations,
  PROPERTY_OBLIGATION_TYPES,
  propertyObligationDue,
} from '@/features/properties/reminders';
import { propertyRoutes } from '@/features/properties/routes';
import { enumLabel, type PropertyObligationType } from '@/lib/domain/enums';
import { todayIso } from '@/lib/format/period';

/** Mülk detayı: tür, sahip, adres; yıl özeti (gelir / gider / net); tür filtresi ve işlemler. */
export default function PropertyDetailScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.READ}>
        <PropertyDetail />
      </RequirePermission>
    </RequireModule>
  );
}

function PropertyDetail() {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const property = useProperty(id);
  const obligations = usePropertyObligations(id);
  const canUpdate = useHasPermission(PROPERTY_PERMISSIONS.UPDATE);
  const [filter, setFilter] = useState<PropertyObligationType | null>(null);
  const today = todayIso();
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));

  if (property.isPending) return <StateView kind="loading" />;
  if (property.isError || !property.data) {
    return (
      <ErrorState
        title={t('common.error')}
        message={property.error?.message}
        actionLabel={t('common.retry')}
        onAction={() => void property.refetch()}
      />
    );
  }
  const p = property.data;
  const list = obligations.data ?? [];
  const currentIds = currentPropertyObligationIds(list);
  const visible = filterPropertyObligations(list, filter);

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: p.name,
          headerRight: canUpdate
            ? () => (
                <HeaderTextAction
                  label={t('common.edit')}
                  onPress={() => router.push(propertyRoutes.edit(id))}
                />
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, canUpdate && { paddingBottom: 96 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={property.isRefetching || obligations.isRefetching}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.background}
            onRefresh={() => {
              void property.refetch();
              void obligations.refetch();
            }}
          />
        }
      >
        <View style={styles.info}>
          <InfoCell label={t('properties.type')} value={enumLabel('propertyType', p.type)} />
          <InfoCell label={t('properties.owner')} value={p.ownerName ?? t('properties.household')} />
        </View>
        {p.address ? (
          <Text variant="caption" muted>
            {`${t('properties.address')}: ${p.address}`}
          </Text>
        ) : null}
        {!p.isActive ? (
          <Text variant="caption" muted>
            {t('properties.inactiveHint')}
          </Text>
        ) : null}
        {p.note ? (
          <Text variant="caption" muted>
            {p.note}
          </Text>
        ) : null}

        <PropertyYearSummarySection propertyId={id} year={year} onYearChange={setYear} />

        <Text variant="label" muted>
          {t('properties.obligations')}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label={t('properties.filterAll')}
            selected={filter === null}
            onPress={() => setFilter(null)}
          />
          {PROPERTY_OBLIGATION_TYPES.map((type) => (
            <Chip
              key={type}
              label={enumLabel('propertyObligationType', type)}
              selected={filter === type}
              onPress={() => setFilter(type)}
            />
          ))}
        </ScrollView>

        {obligations.isPending ? (
          <SkeletonList rows={3} />
        ) : obligations.isError ? (
          <ErrorState
            title={t('common.error')}
            message={obligations.error.message}
            actionLabel={t('common.retry')}
            onAction={() => void obligations.refetch()}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="event-note"
            title={filter ? t('properties.noObligationsOfType') : t('properties.noObligations')}
            message={canUpdate ? t('properties.noObligationsHint') : undefined}
          />
        ) : (
          <View style={styles.card}>
            {visible.map((o, i) => (
              <PropertyObligationRow
                key={o.id}
                obligation={o}
                first={i === 0}
                due={propertyObligationDue(o, currentIds.has(o.id), p.isActive, today)}
                onPress={
                  canUpdate ? () => router.push(propertyRoutes.obligation(id, o.id)) : undefined
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
      {canUpdate ? (
        <View style={[styles.fab, { bottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
          <Button
            title={t('properties.addObligation')}
            icon="add"
            onPress={() => router.push(propertyRoutes.newObligation(id))}
          />
        </View>
      ) : null}
    </View>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.infoCell}>
      <Text variant="caption" muted>
        {label}
      </Text>
      <Text style={styles.infoValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: { flex: 1, backgroundColor: c.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  info: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    padding: 14,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  infoCell: { flex: 1, gap: 2 },
  infoValue: { fontFamily: FontFamily.semibold, fontSize: 14, lineHeight: 18 },
  chips: { gap: Spacing.sm },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    shadowColor: c.primary,
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderRadius: Radius.lg,
  },
}));
