import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import {
  BottomSheet,
  Button,
  DatePickerSheet,
  FormError,
  OptionCards,
  SegmentedControl,
  SelectSheet,
  Text,
  TextField,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useHasPermission } from '@/features/auth/permissions';
import { PickerField } from '@/features/categories/components/DefinitionKit';
import { AssetUnit, enumLabel, enumOptions } from '@/lib/domain/enums';
import { formatDisplayDate, todayIso } from '@/lib/format/period';
import { toast } from '@/stores/toastStore';

import {
  applyMarketSource,
  assetPriceFormToRequest,
  assetPriceToForm,
  parseDecimalInput,
  sanitizeDecimalInput,
  validateAssetPrice,
  type AssetPriceFormErrors,
  type AssetPriceFormValues,
  type AssetPriceMode,
} from '../assetForm';
import { formatDateTime, formatUnitPrice } from '../assetList';
import { ASSET_PRICE_PERMISSIONS } from '../constants';
import { useCreateAssetPrice, useMarketPriceSources, useUpdateAssetPrice } from '../hooks';
import type { AssetPrice } from '../types';

/** Açık sayfanın hedefi: yeni fiyat ya da düzenlenen kayıt. */
export type AssetPriceSheetTarget = { mode: 'new' } | { mode: 'edit'; price: AssetPrice };

/**
 * Fiyat listesi kalemi ekle / düzenle (AssetPrices.Create / Update). Otomatik: piyasa kaynağı seçilir (alış fiyatı,
 * saatte bir güncellenir), birim kaynağa kilitlenir, ad boşsa kaynağın adıyla dolar. Elle: 1 birimin TL fiyatı
 * isteğe bağlı; girilirse fiyat tarihi zorunlu ve bugünle başlar. Silme düğmesi yalnızca AssetPrices.Delete ile.
 */
export function AssetPriceSheet({
  target,
  onClose,
  onDelete,
}: {
  target: AssetPriceSheetTarget | null;
  onClose: () => void;
  onDelete: (price: AssetPrice) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateAssetPrice();
  const update = useUpdateAssetPrice();
  const canDelete = useHasPermission(ASSET_PRICE_PERMISSIONS.DELETE);
  const [values, setValues] = useState<AssetPriceFormValues>(() => assetPriceToForm(null, todayIso()));
  const [errors, setErrors] = useState<AssetPriceFormErrors>({});
  const [dateOpen, setDateOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const sources = useMarketPriceSources(target !== null);
  // Her açılışta alanlar kayıttan yeniden kurulur (render sırasında türetilen durum).
  const [openFor, setOpenFor] = useState<AssetPriceSheetTarget | null>(null);
  if (target !== openFor) {
    setOpenFor(target);
    setValues(assetPriceToForm(target?.mode === 'edit' ? target.price : null, todayIso()));
    setErrors({});
  }

  const editing = target?.mode === 'edit' ? target.price : null;
  const mutation = editing ? update : create;
  const auto = values.mode === 'auto';
  const hasPrice = parseDecimalInput(values.price) !== null;
  const source = sources.data?.find((x) => x.key === values.marketSource);
  const sourceLabel = (x: { buying: number | null; unit: AssetUnit }) =>
    x.buying === null
      ? t('assets.noPrice')
      : t('assets.prices.buying', {
          price: formatUnitPrice(x.buying),
          unit: enumLabel('assetUnit', x.unit),
        });

  const set = (patch: Partial<AssetPriceFormValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors({});
  };

  const close = () => {
    create.reset();
    update.reset();
    onClose();
  };

  const submit = () => {
    const found = validateAssetPrice(values);
    if (Object.keys(found).length) return setErrors(found);
    const request = assetPriceFormToRequest(values);
    const onSuccess = () => {
      toast.success(editing ? t('assets.prices.saved') : t('assets.prices.created'));
      close();
    };
    if (editing) update.mutate({ id: editing.id, ...request }, { onSuccess });
    else create.mutate(request, { onSuccess });
  };

  return (
    <BottomSheet
      visible={target !== null}
      onClose={close}
      title={editing ? t('assets.prices.editTitle') : t('assets.prices.newTitle')}
      actionLabel={t('common.save')}
      onAction={submit}
      actionLoading={mutation.isPending}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormError messages={mutation.error?.messages} />
        <SegmentedControl<AssetPriceMode>
          accessibilityLabel={t('assets.prices.mode')}
          value={values.mode}
          onChange={(mode) => set({ mode })}
          segments={[
            { value: 'auto', label: t('assets.prices.modeAuto') },
            { value: 'manual', label: t('assets.prices.modeManual') },
          ]}
        />
        {auto ? (
          <PickerField
            label={t('assets.prices.source')}
            value={source?.name ?? values.marketSource}
            placeholder={t('assets.form.choose')}
            error={errors.marketSource}
            onPress={() => setSourceOpen(true)}
          />
        ) : null}
        {auto && source ? (
          <Text variant="caption" muted>
            {[sourceLabel(source), formatDateTime(source.updatedAt)].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
        <TextField
          label={t('assets.prices.name')}
          value={values.name}
          onChangeText={(name) => set({ name })}
          maxLength={100}
          placeholder={t('assets.prices.namePlaceholder')}
          error={errors.name}
        />
        {auto ? (
          <TextField
            label={t('assets.prices.unit')}
            value={enumLabel('assetUnit', values.unit)}
            editable={false}
            hint={t('assets.prices.unitLocked')}
          />
        ) : (
          <>
            <OptionCards<AssetUnit>
              label={t('assets.prices.unit')}
              value={values.unit}
              onChange={(unit) => set({ unit })}
              options={enumOptions('assetUnit', AssetUnit)}
            />
            <TextField
              label={t('assets.prices.price')}
              value={values.price ? `₺${values.price}` : ''}
              placeholder="₺0,0000"
              onChangeText={(text) => set({ price: sanitizeDecimalInput(text.replace('₺', '')) })}
              keyboardType="decimal-pad"
              error={errors.price}
              hint={t('assets.prices.priceHint')}
            />
            {hasPrice ? (
              <PickerField
                label={t('assets.prices.priceDate')}
                value={formatDisplayDate(values.priceDate)}
                icon="calendar-today"
                onPress={() => setDateOpen(true)}
              />
            ) : null}
          </>
        )}
        {auto ? (
          <Text variant="caption" muted>
            {t('assets.prices.autoHint')}
          </Text>
        ) : null}
        {editing && editing.assetCount > 0 ? (
          <Text variant="caption" muted>
            {t('assets.prices.usedBy', { count: editing.assetCount })}
          </Text>
        ) : null}
        {editing && canDelete ? (
          <Button
            title={t('assets.prices.delete')}
            variant="danger"
            onPress={() => onDelete(editing)}
          />
        ) : null}
      </ScrollView>
      <DatePickerSheet
        visible={dateOpen}
        onClose={() => setDateOpen(false)}
        value={values.priceDate}
        maxDate={todayIso()}
        title={t('assets.prices.priceDate')}
        onSelect={(priceDate) => set({ priceDate })}
      />
      <SelectSheet<string>
        visible={sourceOpen}
        onClose={() => setSourceOpen(false)}
        title={t('assets.prices.source')}
        value={values.marketSource}
        emptyText={sources.isError ? sources.error.message : t('assets.prices.noSources')}
        options={(sources.data ?? []).map((x) => ({
          value: x.key,
          label: x.name,
          description: sourceLabel(x),
        }))}
        onSelect={(key) => {
          const picked = sources.data?.find((x) => x.key === key);
          if (picked) {
            setValues((v) => applyMarketSource(v, picked));
            setErrors({});
          }
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.md },
});
