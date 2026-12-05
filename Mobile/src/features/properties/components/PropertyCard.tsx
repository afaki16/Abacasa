import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Badge, Icon, Text } from '@/components/ui';
import { makeStyles, Radius, Spacing, useColors } from '@/constants/theme';
import { IconTile } from '@/features/categories/components/DefinitionKit';
import { dueText, toneVariant } from '@/features/vehicles/components/VehicleCard';
import { enumLabel } from '@/lib/domain/enums';
import { formatDisplayDate } from '@/lib/format/period';

import { propertyTypeIcon } from '../constants';
import { propertyBadge } from '../reminders';
import type { Property } from '../types';

/** Mülk listesi kartı: ad, tür · sahip, en yakın hatırlatma rozeti. */
export function PropertyCard({
  property,
  today,
  onPress,
}: {
  property: Property;
  today: string;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const badge = propertyBadge(property, today);
  const meta = [
    enumLabel('propertyType', property.type),
    property.isActive ? (property.ownerName ?? t('properties.household')) : t('common.inactive'),
  ].join(' · ');

  let label: string;
  let variant: 'overdue' | 'pending' | 'neutral' = 'neutral';
  switch (badge.kind) {
    case 'inactive':
      label = t('properties.noReminder');
      break;
    case 'none':
      label = t('properties.noObligation');
      break;
    case 'due':
      label = `${enumLabel('propertyObligationType', badge.type)} · ${dueText(badge.daysLeft)}`;
      variant = toneVariant(badge.tone);
      break;
    case 'next':
      label = t('properties.nextDue', {
        type: enumLabel('propertyObligationType', badge.type),
        date: formatDisplayDate(badge.validUntil),
      });
      break;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[property.name, meta, label].join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        !property.isActive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      <IconTile icon={propertyTypeIcon(property.type)} size={44} />
      <View style={styles.texts}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {property.name}
        </Text>
        <Text variant="label" muted numberOfLines={1}>
          {meta}
        </Text>
        <Badge label={label} variant={variant} style={styles.badge} />
      </View>
      <Icon name="chevron-right" size={20} color={colors.textDisabled} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: Radius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  inactive: { opacity: 0.7 },
  pressed: { backgroundColor: c.surface },
  texts: { flex: 1, minWidth: 0, gap: 3 },
  badge: { alignSelf: 'flex-start', marginTop: Spacing.xs },
}));
