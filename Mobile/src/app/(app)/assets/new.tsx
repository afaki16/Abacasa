import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui';
import { AssetForm } from '@/features/assets/components/AssetForm';
import { ASSET_PERMISSIONS } from '@/features/assets/constants';
import { useCreateAsset } from '@/features/assets/hooks';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { RequireModule } from '@/features/household/components/RequireModule';
import { toast } from '@/stores/toastStore';

/** Mal varlığı kalemi ekle; kayıttan sonra listeye dönülür. */
export default function NewAssetScreen() {
  return (
    <RequireModule module="assets">
      <RequirePermission permission={ASSET_PERMISSIONS.CREATE}>
        <NewAsset />
      </RequirePermission>
    </RequireModule>
  );
}

function NewAsset() {
  const { t } = useTranslation();
  const create = useCreateAsset();
  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('assets.newTitle') }} />
      <AssetForm
        pending={create.isPending}
        error={create.error}
        onSubmit={(request) =>
          create.mutate(request, {
            onSuccess: () => {
              toast.success(t('assets.created'));
              router.back();
            },
          })
        }
      />
    </Screen>
  );
}
