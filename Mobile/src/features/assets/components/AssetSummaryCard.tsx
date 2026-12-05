import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Text } from '@/components/ui';
import { makeStyles, Radius, Spacing } from '@/constants/theme';
import { formatMoney } from '@/lib/format/money';
import { plural } from '@/lib/i18n';

/**
 * Toplam servet (TL, bugünün kuru / fiyat listesiyle). Değeri olmayan kalemler toplama girmez; sayıları soluk
 * satırda gösterilir. Kişi filtresi seçiliyse o kişinin toplamı gösterilir.
 */
export function AssetSummaryCard({
  title,
  totalInTry,
  count,
  missingValueCount,
}: {
  title: string;
  totalInTry: number;
  count: number;
  missingValueCount: number;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text variant="label" muted>
            {title}
          </Text>
          <Text tabular style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(totalInTry)}
          </Text>
          {missingValueCount > 0 ? (
            <Text variant="caption" muted>
              {plural('assets.summary.missing', missingValueCount, { count: missingValueCount })}
            </Text>
          ) : null}
        </View>
        <Badge label={plural('assets.summary.count', count, { count })} variant="neutral" />
      </View>
      <Text variant="caption" muted>
        {t('assets.summary.hint')}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  flex: { flex: 1, gap: 2 },
  total: { fontWeight: '700', fontSize: 24, lineHeight: 30 },
}));
