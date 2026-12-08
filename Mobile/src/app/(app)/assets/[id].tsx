import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmDialog, ErrorState, Screen, StateView } from '@/components/ui';
import { AssetForm } from '@/features/assets/components/AssetForm';
import { ASSET_PERMISSIONS } from '@/features/assets/constants';
import { useAsset, useDeleteAsset, useUpdateAsset } from '@/features/assets/hooks';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useHasPermission } from '@/features/auth/permissions';
import { RequireModule } from '@/features/household/components/RequireModule';
import { toast } from '@/stores/toastStore';

/** Mal varlığı kalemini düzenle ve yetkiye göre sil. */
export default function EditAssetScreen() {
  return (
    <RequireModule module="assets">
      <RequirePermission permission={ASSET_PERMISSIONS.UPDATE}>
        <EditAsset />
      </RequirePermission>
    </RequireModule>
  );
}

function EditAsset() {
  const { t } = useTranslation();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const asset = useAsset(id);
  const update = useUpdateAsset();
  const remove = useDeleteAsset();
  const canDelete = useHasPermission(ASSET_PERMISSIONS.DELETE);
  const [confirm, setConfirm] = useState(false);

  if (asset.isPending) return <StateView kind="loading" />;
  if (asset.isError || !asset.data) {
    return (
      <ErrorState
        title={t('common.error')}
        message={asset.error?.message}
        actionLabel={t('common.retry')}
        onAction={() => void asset.refetch()}
      />
    );
  }
  const a = asset.data;

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('assets.editTitle') }} />
      <AssetForm
        asset={a}
        pending={update.isPending}
        error={update.error}
        onSubmit={(request) =>
          update.mutate(
            { id, ...request },
            {
              onSuccess: () => {
                toast.success(t('assets.saved'));
                router.back();
              },
            },
          )
        }
      />
      {canDelete ? (
        <Button title={t('assets.delete')} variant="danger" onPress={() => setConfirm(true)} />
      ) : null}
      <ConfirmDialog
        visible={confirm}
        title={t('assets.deleteTitle')}
        message={t('assets.deleteMessage', { name: a.name })}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setConfirm(false);
              toast.success(t('assets.deleted'));
              router.back();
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
