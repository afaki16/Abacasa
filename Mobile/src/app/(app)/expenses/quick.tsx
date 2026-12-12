import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { HeaderTextAction } from '@/features/categories/components/DefinitionKit';
import { QuickExpenseEntry } from '@/features/expenses/components/QuickExpenseEntry';
import { EXPENSE_PERMISSIONS } from '@/features/expenses/constants';

/**
 * Hızlı harcama girişi (Expenses.Create): "Ekle" sayfasındaki Harcama satırı, Harcamalar ve Özet boş durumları açar.
 * Art arda kayıt girilir; ekran "Bitti" (ya da kapat) ile kapanır. "Ayrıntılı form" tam forma (expenses/new) geçer.
 */
export default function QuickExpenseScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen
        options={{
          title: t('expenses.quick.title'),
          presentation: 'modal',
          headerRight: () => <HeaderTextAction label={t('expenses.quick.done')} onPress={() => router.back()} />,
        }}
      />
      <RequirePermission permission={EXPENSE_PERMISSIONS.CREATE}>
        <QuickExpenseEntry />
      </RequirePermission>
    </>
  );
}
