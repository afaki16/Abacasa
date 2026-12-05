import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ErrorState, Skeleton, Text } from '@/components/ui';
import { FontFamily, makeStyles, Radius, Spacing, useColors } from '@/constants/theme';
import { YearStepper } from '@/features/ledger/components/YearStepper';
import { formatMoney } from '@/lib/format/money';

import { usePropertyYearSummary } from '../hooks';
import type { PropertySummaryLine } from '../types';

/**
 * Mülk detayındaki yıl özeti: yıl seçici, Gelir / Gider / Net, ardından gelir ve gider kalemleri (yıl toplamı).
 * Değerler sunucuda mülke bağlı harcama, sabit ödeme ve yıllık tablo kalemlerinden hesaplanır.
 */
export function PropertyYearSummarySection({
  propertyId,
  year,
  onYearChange,
}: {
  propertyId: number;
  year: number;
  onYearChange: (year: number) => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const summary = usePropertyYearSummary(propertyId, year);
  const data = summary.data;

  return (
    <View style={styles.section}>
      <Text variant="label" muted>
        {t('properties.summary.title')}
      </Text>
      <YearStepper year={year} onChange={onYearChange} />
      {summary.isPending ? (
        <Skeleton height={64} />
      ) : summary.isError || !data ? (
        <ErrorState
          title={t('common.error')}
          message={summary.error?.message}
          actionLabel={t('common.retry')}
          onAction={() => void summary.refetch()}
        />
      ) : (
        <>
          <View style={styles.totals}>
            <Total label={t('properties.summary.income')} value={data.incomeTotal} color={colors.success} />
            <Total label={t('properties.summary.expense')} value={data.expenseTotal} color={colors.danger} />
            <Total
              label={t('properties.summary.net')}
              value={data.netTotal}
              color={data.netTotal < 0 ? colors.danger : colors.text}
            />
          </View>
          <Lines title={t('properties.summary.incomeLines')} lines={data.incomeLines} />
          <Lines title={t('properties.summary.expenseLines')} lines={data.expenseLines} />
          <Text variant="caption" muted>
            {t('properties.summary.hint')}
          </Text>
        </>
      )}
    </View>
  );
}

function Total({ label, value, color }: { label: string; value: number; color: string }) {
  const styles = useStyles();
  return (
    <View style={styles.cell} accessible accessibilityLabel={`${label}: ${formatMoney(value)}`}>
      <Text variant="caption" muted>
        {label}
      </Text>
      <Text tabular color={color} style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {formatMoney(value)}
      </Text>
    </View>
  );
}

function Lines({ title, lines }: { title: string; lines: PropertySummaryLine[] }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Text variant="bodyStrong" style={styles.cardTitle}>
        {title}
      </Text>
      {lines.length === 0 ? (
        <Text variant="caption" muted style={styles.empty}>
          {t('properties.summary.noLines')}
        </Text>
      ) : (
        lines.map((line) => (
          <View key={line.key} style={[styles.line, styles.divider]}>
            <Text style={styles.flex} numberOfLines={1}>
              {line.name}
            </Text>
            <Text variant="bodyStrong" tabular>
              {formatMoney(line.total)}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: Spacing.sm },
  totals: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    padding: 14,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  cell: { flex: 1, gap: 2 },
  value: { fontFamily: FontFamily.semibold, fontSize: 14, lineHeight: 18 },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  cardTitle: { paddingHorizontal: 14, paddingVertical: Spacing.md },
  empty: { paddingHorizontal: 14, paddingBottom: Spacing.md },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: Spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  flex: { flex: 1 },
}));
