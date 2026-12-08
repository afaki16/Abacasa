import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/ui';

import { useModule, type ModuleKey } from '../modules';

/**
 * Hanenin isteğe bağlı modülüne ait ekran kapısı (activeTenant.modules). Modül kapalıysa ekran yerine bilgi
 * gösterilir ve ekranın uçları çağrılmaz; modülü hane yöneticisi Hane ayarları → Modüller'den açar.
 */
export function RequireModule({ module, children }: { module: ModuleKey; children: ReactNode }) {
  const { t } = useTranslation();
  const enabled = useModule(module);
  if (!enabled) {
    const name = t(`householdScreen.modules.names.${module}`);
    return (
      <EmptyState
        icon="extension-off"
        tone="neutral"
        title={t('householdScreen.modules.offTitle', { name })}
        message={t('householdScreen.modules.offMessage', { name })}
      />
    );
  }
  return <>{children}</>;
}
