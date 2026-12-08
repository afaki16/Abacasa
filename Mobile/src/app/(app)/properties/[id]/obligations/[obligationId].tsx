import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmDialog, ErrorState, Screen, StateView } from '@/components/ui';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { RequireModule } from '@/features/household/components/RequireModule';
import { PropertyObligationForm } from '@/features/properties/components/PropertyObligationForm';
import { PROPERTY_PERMISSIONS } from '@/features/properties/constants';
import {
  useDeletePropertyObligation,
  usePropertyObligations,
  useUpdatePropertyObligation,
} from '@/features/properties/hooks';
import { buildPropertyObligationRequest } from '@/features/properties/reminders';
import { enumLabel } from '@/lib/domain/enums';
import { toast } from '@/stores/toastStore';

/**
 * Mülk işlemi düzenle / sil. Bağlı canlı harcaması varsa tarih/tutar değişikliği ve silme harcamaya yansır
 * (tersi yansımaz).
 */
export default function EditPropertyObligationScreen() {
  return (
    <RequireModule module="properties">
      <RequirePermission permission={PROPERTY_PERMISSIONS.UPDATE}>
        <EditPropertyObligation />
      </RequirePermission>
    </RequireModule>
  );
}

function EditPropertyObligation() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; obligationId: string }>();
  const propertyId = Number(params.id);
  const obligationId = Number(params.obligationId);
  const obligations = usePropertyObligations(propertyId);
  const update = useUpdatePropertyObligation();
  const remove = useDeletePropertyObligation();
  const [confirm, setConfirm] = useState(false);

  if (obligations.isPending) return <StateView kind="loading" />;
  const obligation = obligations.data?.find((o) => o.id === obligationId);
  if (obligations.isError || !obligation) {
    return (
      <ErrorState
        title={obligations.isError ? t('common.error') : t('properties.obligationNotFound')}
        message={obligations.error?.message}
        actionLabel={t('common.retry')}
        onAction={() => void obligations.refetch()}
      />
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Stack.Screen options={{ title: t('properties.obligationEditTitle') }} />
      <PropertyObligationForm
        obligation={obligation}
        pending={update.isPending}
        error={update.error}
        onSubmit={(values) =>
          update.mutate(
            { propertyId, obligationId, ...buildPropertyObligationRequest(values, obligation) },
            {
              onSuccess: () => {
                toast.success(t('properties.obligationSaved'));
                router.back();
              },
            },
          )
        }
      />
      <Button
        title={t('properties.obligationDelete')}
        variant="danger"
        onPress={() => setConfirm(true)}
      />
      <ConfirmDialog
        visible={confirm}
        title={t('properties.obligationDeleteTitle', {
          type: enumLabel('propertyObligationType', obligation.type),
        })}
        message={
          obligation.hasExpense
            ? t('properties.obligationDeleteWithExpense')
            : t('properties.obligationDeleteMessage')
        }
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(
            { propertyId, obligationId, hasExpense: obligation.hasExpense },
            {
              onSuccess: () => {
                setConfirm(false);
                toast.success(t('properties.obligationDeleted'));
                router.back();
              },
              onError: (e) => {
                setConfirm(false);
                toast.error(e.message);
              },
            },
          )
        }
      />
    </Screen>
  );
}
