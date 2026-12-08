import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyObligationForm } from '@/features/properties/components/PropertyObligationForm';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import { useCreatePropertyObligation } from '@/features/properties/hooks';
import {
  buildPropertyObligationRequest,
  PROPERTY_OBLIGATION_TYPES,
} from '@/features/properties/reminders';
import type { PropertyObligationType } from '@/lib/domain/enums';
import { toast } from '@/stores/toastStore';

/** Mülk işlemi ekle: /properties/5/obligations/new[?type=Dask]. İşlem eklemek Properties.Update ister. */
export default function NewPropertyObligationScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.UPDATE}>
        <NewPropertyObligation />
      </RequirePermission>
    </RequireModule>
  );
}

function NewPropertyObligation() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; type?: string }>();
  const propertyId = Number(params.id);
  const type = PROPERTY_OBLIGATION_TYPES.find((x) => x === params.type) as
    | PropertyObligationType
    | undefined;
  const create = useCreatePropertyObligation();

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('properties.obligationNewTitle') }} />
      <PropertyObligationForm
        defaultType={type}
        pending={create.isPending}
        error={create.error}
        onSubmit={(values) =>
          create.mutate(
            { propertyId, ...buildPropertyObligationRequest(values) },
            {
              onSuccess: (o) => {
                toast.success(
                  o.hasExpense
                    ? t('properties.obligationCreatedWithExpense')
                    : t('properties.obligationCreated'),
                );
                router.back();
              },
            },
          )
        }
      />
    </Screen>
  );
}
