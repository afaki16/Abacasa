import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button, FormError, FormField, next, SelectSheet, SwitchCard } from '@/components/ui';
import { toNullable, vmsg } from '@/features/auth/validation';
import { PickerField } from '@/features/categories/components/DefinitionKit';
import { usePersonOptions } from '@/features/people/hooks';
import type { ApiError } from '@/lib/api';
import { enumLabel, PropertyType } from '@/lib/domain/enums';

import { PROPERTY_TYPE_ICONS, propertyTypeIcon } from '../constants';
import type { Property } from '../types';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'validation.required')
    .max(100, vmsg('validation.maxLength', { max: 100 })),
  type: z.nativeEnum(PropertyType),
  ownerPersonId: z.number().nullable(),
  address: z.string().max(200, vmsg('validation.maxLength', { max: 200 })),
  note: z.string().max(200, vmsg('validation.maxLength', { max: 200 })),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export interface PropertyFormSubmit {
  name: string;
  type: PropertyType;
  ownerPersonId: number | null;
  address: string | null;
  note: string | null;
  isActive: boolean;
}

/** Mülk ekle / düzenle formu. Aktiflik yalnızca düzenlemede. */
export function PropertyForm({
  property,
  pending,
  error,
  onSubmit,
}: {
  property?: Property;
  pending: boolean;
  error: ApiError | null;
  onSubmit: (values: PropertyFormSubmit) => void;
}) {
  const { t } = useTranslation();
  const people = usePersonOptions();
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const { control, handleSubmit, setFocus, setValue } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: property?.name ?? '',
      type: property?.type ?? PropertyType.Residence,
      ownerPersonId: property?.ownerPersonId ?? null,
      address: property?.address ?? '',
      note: property?.note ?? '',
      isActive: property?.isActive ?? true,
    },
  });
  const [ownerPersonId, type] = useWatch({ control, name: ['ownerPersonId', 'type'] });
  const ownerName =
    ownerPersonId === null
      ? t('properties.household')
      : (people.data?.find((p) => p.id === ownerPersonId)?.name ?? property?.ownerName ?? '');

  const submit = () =>
    handleSubmit((v) =>
      onSubmit({
        name: v.name.trim(),
        type: v.type,
        ownerPersonId: v.ownerPersonId,
        address: toNullable(v.address),
        note: toNullable(v.note),
        isActive: v.isActive,
      }),
    )();

  return (
    <View style={styles.container}>
      <FormError messages={error?.messages} />
      <FormField
        control={control}
        name="name"
        label={t('properties.form.name')}
        maxLength={100}
        {...next(() => setFocus('address'))}
      />
      <PickerField
        label={t('properties.form.propertyType')}
        value={enumLabel('propertyType', type)}
        onPress={() => setTypeOpen(true)}
      />
      <PickerField
        label={t('properties.form.owner')}
        value={ownerName}
        onPress={() => setOwnerOpen(true)}
      />
      <FormField
        control={control}
        name="address"
        label={t('properties.form.address')}
        placeholder={t('properties.form.optional')}
        maxLength={200}
        {...next(() => setFocus('note'))}
      />
      <FormField
        control={control}
        name="note"
        label={t('properties.form.note')}
        placeholder={t('properties.form.optional')}
        maxLength={200}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {property ? (
        <Controller
          control={control}
          name="isActive"
          render={({ field }) => (
            <SwitchCard
              title={t('common.active')}
              description={t('properties.form.activeHint')}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      ) : null}
      <Button title={t('common.save')} loading={pending} onPress={submit} />
      <SelectSheet<PropertyType>
        visible={typeOpen}
        onClose={() => setTypeOpen(false)}
        title={t('properties.form.propertyType')}
        value={type}
        options={(Object.keys(PROPERTY_TYPE_ICONS) as PropertyType[]).map((v) => ({
          value: v,
          label: enumLabel('propertyType', v),
          icon: propertyTypeIcon(v),
        }))}
        onSelect={(v) => setValue('type', v, { shouldDirty: true })}
      />
      <SelectSheet<number>
        visible={ownerOpen}
        onClose={() => setOwnerOpen(false)}
        title={t('properties.form.owner')}
        value={ownerPersonId ?? 0}
        options={[
          { value: 0, label: t('properties.household'), icon: 'home' },
          ...(people.data ?? []).map((p) => ({
            value: p.id,
            label: p.name,
            description: p.relation ?? undefined,
          })),
        ]}
        onSelect={(v) => setValue('ownerPersonId', v === 0 ? null : v, { shouldDirty: true })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
});
