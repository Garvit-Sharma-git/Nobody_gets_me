import { useRouter } from 'expo-router';

import { IconButton } from '@/presentation/components/icon-button';

/** Settings, top left on Home, Chat and History. */
export function SettingsButton() {
  const router = useRouter();
  return (
    <IconButton
      testID="open-settings"
      icon="settings-outline"
      label="Settings"
      onPress={() => router.push('/settings')}
    />
  );
}
