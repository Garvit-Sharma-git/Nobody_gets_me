import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/presentation/components/tab-bar';
import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * Four places: Home, where sessions start; Chat, the guided conversation; History; and Settings.
 * The call button sits top right on each.
 */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarButtonTestID: 'tab-home' }} />
      <Tabs.Screen name="chat" options={{ title: 'Chat', tabBarButtonTestID: 'tab-chat' }} />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarButtonTestID: 'tab-history' }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarButtonTestID: 'tab-settings' }}
      />
    </Tabs>
  );
}
