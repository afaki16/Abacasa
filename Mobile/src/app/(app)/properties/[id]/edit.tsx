import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmDialog, ErrorState, Screen, StateView } from '@/components/ui';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyForm } from '@/features/properties/components/PropertyForm';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import { useDeleteProperty, useProperty, useUpdateProperty } from '@/features/properties/hooks';
import { propertyRoutes } from '@/features/properties/routes';
import { toast } from '@/stores/toastStore';

/** Mülk düzenle (ad, tür, sahip, adres, not, aktiflik) ve yetkiye göre sil (kullanımdaysa 409 mesajı). */
export default function EditPropertyScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.UPDATE}>
        <EditProperty />
      </RequirePermission>
    </RequireModule>
  );
}

function EditProperty() {
  const { t } = useTranslation();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const property = useProperty(id);
  const update = useUpdateProperty();
  const remove = useDeleteProperty();
  const canDelete = useHasPermission(PROPERTY_PERMISSIONS.DELETE);
  const [confirm, setConfirm] = useState(false);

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

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('properties.editTitle') }} />
      <PropertyForm
        property={p}
        pending={update.isPending}
        error={update.error}
        onSubmit={(values) =>
          update.mutate(
            { id, ...values },
            {
              onSuccess: () => {
                toast.success(t('properties.saved'));
                router.back();
              },
            },
          )
        }
      />
      {canDelete ? (
        <Button title={t('properties.delete')} variant="danger" onPress={() => setConfirm(true)} />
      ) : null}
      <ConfirmDialog
        visible={confirm}
        title={t('properties.deleteTitle')}
        message={t('properties.deleteMessage', { name: p.name })}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setConfirm(false);
              toast.success(t('properties.deleted'));
              router.dismissTo(propertyRoutes.index);
            },
            onError: (e) => {
              setConfirm(false);
              toast.error(e.message);
            },
          })
        }
      />
    </Screen>
  );
}
