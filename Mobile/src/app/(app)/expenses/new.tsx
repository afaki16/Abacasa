import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { ExpenseForm } from '@/features/expenses/components/ExpenseForm';
import { EXPENSE_PERMISSIONS } from '@/features/expenses/constants';
import { useCreateExpense } from '@/features/expenses/hooks';
import { formParamsToValues } from '@/features/expenses/quickEntry';
import { toast } from '@/stores/toastStore';

/**
 * Harcama ekle (ayrıntılı form): tam ekran, sol üstte kapat. Hızlı girişteki "Ayrıntılı form"dan açılır; oradaki
 * değerler route parametreleriyle gelir (quickEntry → formParamsToValues).
 */
export default function NewExpenseScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('expenses.newTitle'), presentation: 'modal' }} />
      <RequirePermission permission={EXPENSE_PERMISSIONS.CREATE}>
        <NewExpense />
      </RequirePermission>
    </>
  );
}

function NewExpense() {
  const { t } = useTranslation();
  const create = useCreateExpense();
  const params = useLocalSearchParams();
  // Yalnızca ilk açılıştaki parametreler (form bir kez kurulur).
  const [initialValues] = useState(() => formParamsToValues(params));

  return (
    <Screen scroll edges={['bottom']} contentStyle={styles.content}>
      <ExpenseForm
        variant="quick"
        initialValues={initialValues}
        onSave={create.mutateAsync}
        onSaved={(andNew) => {
          if (andNew) {
            toast.success(t('expenses.toast.createdAddNext'));
          } else {
            toast.success(t('expenses.toast.created'));
            router.back();
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: 0 },
});
