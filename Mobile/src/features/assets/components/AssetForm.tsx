import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AmountField,
  Button,
  Card,
  CurrencyPickerSheet,
  FormError,
  FormField,
  next,
  OptionCards,
  SelectSheet,
  Text,
  TextField,
} from '@/components/ui';
import { useHasPermission } from '@/features/auth/permissions';
import { PickerField } from '@/features/categories/components/DefinitionKit';
import { usePersonOptions } from '@/features/people/hooks';
import type { ApiError } from '@/lib/api';
import { AssetUnit, AssetValuation, enumLabel, enumOptions, type AssetKind } from '@/lib/domain/enums';
import { formatShortDate } from '@/lib/format/period';

import {
  assetFormSchema,
  assetFormToRequest,
  assetToForm,
  sanitizeDecimalInput,
  type AssetFormValues,
} from '../assetForm';
import { formatUnitPrice } from '../assetList';
import { ASSET_KIND_ICONS, ASSET_PRICE_PERMISSIONS, assetKindIcon } from '../constants';
import { useAssetPrices } from '../hooks';
import type { Asset, SaveAssetRequest } from '../types';

/**
 * Mal varlığı ekle / düzenle formu. Değerlemeye göre alanlar: Kur → para birimi; Fiyat listesi → fiyat kalemi
 * (miktar fiyatın biriminde); Elle değer → birim ve isteğe bağlı TL değer.
 */
export function AssetForm({
  asset,
  pending,
  error,
  onSubmit,
}: {
  asset?: Asset;
  pending: boolean;
  error: ApiError | null;
  onSubmit: (values: SaveAssetRequest) => void;
}) {
  const { t } = useTranslation();
  const people = usePersonOptions();
  const canReadPrices = useHasPermission(ASSET_PRICE_PERMISSIONS.READ);
  const prices = useAssetPrices(canReadPrices);
  const [sheet, setSheet] = useState<'kind' | 'owner' | 'currency' | 'price' | null>(null);
  const { control, handleSubmit, setFocus, setValue } = useForm<AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    defaultValues: assetToForm(asset),
  });
  const [kind, ownerPersonId, valuation, currency, assetPriceId] = useWatch({
    control,
    name: ['kind', 'ownerPersonId', 'valuation', 'currency', 'assetPriceId'],
  });

  const ownerName =
    ownerPersonId === null
      ? t('assets.household')
      : (people.data?.find((p) => p.id === ownerPersonId)?.name ?? asset?.ownerName ?? '');
  const selectedPrice = prices.data?.find((p) => p.id === assetPriceId);
  const priceName = selectedPrice?.name ?? (assetPriceId === asset?.assetPriceId ? asset?.assetPriceName : null);
  const priceUnit = selectedPrice?.unit ?? (assetPriceId === asset?.assetPriceId ? asset?.unit : null);

  const quantityLabel =
    valuation === 'Currency'
      ? t('assets.form.quantityCurrency', { currency: t(`ui.currency.short.${currency}`) })
      : valuation === 'Price' && priceUnit
        ? t('assets.form.quantityUnit', { unit: enumLabel('assetUnit', priceUnit) })
        : t('assets.form.quantity');

  const submit = () => handleSubmit((v) => onSubmit(assetFormToRequest(v)))();
  const close = () => setSheet(null);

  return (
    <View style={styles.container}>
      <FormError messages={error?.messages} />
      <Card title={t('assets.form.sectionItem')}>
        <View style={styles.section}>
          <FormField
            control={control}
            name="name"
            label={t('assets.form.name')}
            maxLength={100}
            {...next(() => setFocus('quantity'))}
          />
          <PickerField
            label={t('assets.form.kind')}
            value={enumLabel('assetKind', kind)}
            onPress={() => setSheet('kind')}
          />
          <PickerField
            label={t('assets.form.owner')}
            value={ownerName}
            onPress={() => setSheet('owner')}
          />
        </View>
      </Card>

      <Card title={t('assets.form.sectionValue')}>
        <View style={styles.section}>
          <Controller
            control={control}
            name="valuation"
            render={({ field }) => (
              <OptionCards<AssetValuation>
                label={t('assets.form.valuation')}
                value={field.value}
                onChange={field.onChange}
                options={enumOptions('assetValuation', AssetValuation).map((o) => ({
                  ...o,
                  description: t(`assets.form.valuationHint.${o.value}`),
                }))}
              />
            )}
          />
          {valuation === 'Currency' ? (
            <PickerField
              label={t('assets.form.currency')}
              value={enumLabel('currency', currency)}
              onPress={() => setSheet('currency')}
            />
          ) : null}
          {valuation === 'Price' ? (
            <Controller
              control={control}
              name="assetPriceId"
              render={({ fieldState }) => (
                <PickerField
                  label={t('assets.form.price')}
                  value={priceName}
                  placeholder={canReadPrices ? t('assets.form.choose') : t('assets.form.noPriceAccess')}
                  disabled={!canReadPrices}
                  error={fieldState.error?.message}
                  onPress={() => setSheet('price')}
                />
              )}
            />
          ) : null}
          {valuation === 'Manual' ? (
            <Controller
              control={control}
              name="unit"
              render={({ field }) => (
                <OptionCards<AssetUnit>
                  label={t('assets.form.unit')}
                  value={field.value}
                  onChange={field.onChange}
                  options={enumOptions('assetUnit', AssetUnit)}
                />
              )}
            />
          ) : null}
          <Controller
            control={control}
            name="quantity"
            render={({ field, fieldState }) => (
              <TextField
                ref={field.ref}
                label={quantityLabel}
                value={field.value}
                onChangeText={(text) => field.onChange(sanitizeDecimalInput(text))}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="decimal-pad"
                placeholder="0"
                {...next(() => setFocus('note'))}
              />
            )}
          />
          {valuation === 'Manual' ? (
            <Controller
              control={control}
              name="manualValue"
              render={({ field, fieldState }) => (
                <View style={styles.labeled}>
                  <Text variant="label" muted>
                    {t('assets.form.manualValue')}
                  </Text>
                  <AmountField
                    variant="inline"
                    currency="TRY"
                    label={t('assets.form.manualValue')}
                    value={field.value}
                    onChangeValue={field.onChange}
                    error={fieldState.error?.message}
                  />
                  <Text variant="caption" muted>
                    {t('assets.form.manualValueHint')}
                  </Text>
                </View>
              )}
            />
          ) : null}
          {valuation === 'Price' && selectedPrice ? (
            <Text variant="caption" muted>
              {selectedPrice.price === null
                ? t('assets.noPrice')
                : [
                    t('assets.form.priceInfo', {
                      price: formatUnitPrice(selectedPrice.price),
                      unit: enumLabel('assetUnit', selectedPrice.unit),
                      date: formatShortDate(selectedPrice.priceDate),
                    }),
                    selectedPrice.marketSource ? t('assets.prices.autoBadge') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </Text>
          ) : null}
        </View>
      </Card>

      <FormField
        control={control}
        name="note"
        label={t('assets.form.note')}
        placeholder={t('assets.form.optional')}
        maxLength={200}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title={t('common.save')} loading={pending} onPress={submit} />

      <SelectSheet<AssetKind>
        visible={sheet === 'kind'}
        onClose={close}
        title={t('assets.form.kind')}
        value={kind}
        options={(Object.keys(ASSET_KIND_ICONS) as AssetKind[]).map((v) => ({
          value: v,
          label: enumLabel('assetKind', v),
          icon: assetKindIcon(v),
        }))}
        onSelect={(v) => setValue('kind', v, { shouldDirty: true })}
      />
      <SelectSheet<number>
        visible={sheet === 'owner'}
        onClose={close}
        title={t('assets.form.owner')}
        value={ownerPersonId ?? 0}
        options={[
          { value: 0, label: t('assets.household'), icon: 'home' },
          ...(people.data ?? []).map((p) => ({
            value: p.id,
            label: p.name,
            description: p.relation ?? undefined,
          })),
        ]}
        onSelect={(v) => setValue('ownerPersonId', v === 0 ? null : v, { shouldDirty: true })}
      />
      <CurrencyPickerSheet
        visible={sheet === 'currency'}
        onClose={close}
        value={currency}
        onSelect={(v) => setValue('currency', v, { shouldDirty: true, shouldValidate: false })}
      />
      <SelectSheet<number>
        visible={sheet === 'price'}
        onClose={close}
        title={t('assets.form.price')}
        value={assetPriceId}
        emptyText={t('assets.prices.emptyTitle')}
        options={(prices.data ?? []).map((p) => ({
          value: p.id,
          label: p.name,
          icon: p.marketSource ? ('autorenew' as const) : ('sell' as const),
          description: [
            p.price === null
              ? `${enumLabel('assetUnit', p.unit)} · ${t('assets.noPrice')}`
              : `${formatUnitPrice(p.price)} / ${enumLabel('assetUnit', p.unit)}`,
            p.marketSource ? t('assets.prices.autoBadge') : null,
          ]
            .filter(Boolean)
            .join(' · '),
        }))}
        onSelect={(v) => setValue('assetPriceId', v, { shouldDirty: true, shouldValidate: true })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  section: { gap: 14 },
  labeled: { gap: 6 },
});
