import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { VoiceExpense } from '@/features/expenses/components/VoiceExpense';
import { EXPENSE_PERMISSIONS } from '@/features/expenses/constants';
import { clearPendingLink } from '@/lib/navigation/pendingLink';

/**
 * Sesli harcama: Harcamalar listesindeki mikrofon düğmesinden ve Android ana ekran kısayolundan
 * (abacasa://expenses/voice) açılır. Girişsiz açılırsa giriş sonrası buraya dönülür (lib/navigation/pendingLink).
 */
export default function VoiceExpenseScreen() {
  const { t } = useTranslation();

  // Link bu ekranla karşılandı; kök layout girişten sonra tekrar açmasın.
  useEffect(() => {
    clearPendingLink('/expenses/voice');
  }, []);

  return (
    <>
      <Stack.Screen options={{ title: t('expenses.voice.title'), presentation: 'modal' }} />
      <RequirePermission permission={EXPENSE_PERMISSIONS.CREATE}>
        <Screen scroll edges={['bottom']} contentStyle={styles.content}>
          <VoiceExpense />
        </Screen>
      </RequirePermission>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
});
