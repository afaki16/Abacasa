import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { makeStyles, Spacing, useColors } from '@/constants/theme';
import { CardSegment, DefinitionRow, IconTile } from '@/features/categories/components/DefinitionKit';
import { enumLabel } from '@/lib/domain/enums';
import { formatMoney } from '@/lib/format/money';

import { assetQuantityText } from '../assetList';
import { assetKindIcon } from '../constants';
import type { Asset } from '../types';

/** Sahip grubundaki kalem satırı: tür ikonu, ad, miktar + birim, sağda TL değeri ya da "Fiyat yok". */
export function AssetRow({
  asset,
  first,
  last,
  onPress,
}: {
  asset: Asset;
  first: boolean;
  last: boolean;
  /** Yalnızca Assets.Update varsa (düzenle). */
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const colors = useColors();
  const quantity = assetQuantityText(asset);
  const value = asset.valueInTry === null ? t('assets.noPrice') : formatMoney(asset.valueInTry);
  return (
    <CardSegment first={first} last={last}>
      <DefinitionRow
        leading={<IconTile icon={assetKindIcon(asset.kind)} />}
        title={asset.name}
        subtitle={[quantity, asset.assetPriceName].filter(Boolean).join(' · ')}
        accessibilityLabel={[asset.name, enumLabel('assetKind', asset.kind), quantity, value].join(', ')}
        trailing={
          <View style={styles.value}>
            <Text
              tabular
              variant={asset.valueInTry === null ? 'caption' : 'bodyStrong'}
              color={asset.valueInTry === null ? colors.textMuted : colors.text}
              numberOfLines={1}
            >
              {value}
            </Text>
          </View>
        }
        onPress={onPress}
      />
    </CardSegment>
  );
}

const useStyles = makeStyles(() => ({
  value: { alignItems: 'flex-end', maxWidth: '45%', paddingLeft: Spacing.xs },
}));
