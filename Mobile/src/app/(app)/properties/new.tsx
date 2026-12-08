import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyForm } from '@/features/properties/components/PropertyForm';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import { useCreateProperty } from '@/features/properties/hooks';
import { propertyRoutes } from '@/features/properties/routes';
import { toast } from '@/stores/toastStore';

/** Mülk ekle; kayıttan sonra mülk detayına geçilir (geri tuşu listeye döner). */
export default function NewPropertyScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.CREATE}>
        <NewProperty />
      </RequirePermission>
    </RequireModule>
  );
}

function NewProperty() {
  const { t } = useTranslation();
  const create = useCreateProperty();
  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('properties.newTitle') }} />
      <PropertyForm
        pending={create.isPending}
        error={create.error}
        onSubmit={(v) =>
          create.mutate(
            {
              name: v.name,
              type: v.type,
              ownerPersonId: v.ownerPersonId,
              address: v.address,
              note: v.note,
            },
            {
              onSuccess: (property) => {
                toast.success(t('properties.created'));
                router.replace(propertyRoutes.detail(property.id));
              },
            },
          )
        }
      />
    </Screen>
  );
}
