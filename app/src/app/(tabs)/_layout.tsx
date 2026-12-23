import { Tabs } from 'expo-router';
import { colors, Icon } from '../../ui/components';

const TABS = [
  { name: 'index', title: 'Documents', icon: 'folder-outline' },
  { name: 'vehicles', title: 'Vehicles', icon: 'car-outline' },
  { name: 'fds', title: 'FDs', icon: 'bank-outline' },
  { name: 'reminders', title: 'Reminders', icon: 'bell-outline' },
  { name: 'settings', title: 'Settings', icon: 'cog-outline' },
];

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, sceneStyle: { backgroundColor: colors.bg } }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name} name={tab.name}
          options={{ title: tab.title, tabBarIcon: ({ color }) => <Icon name={tab.icon} color={color as string} /> }} />
      ))}
    </Tabs>
  );
}
