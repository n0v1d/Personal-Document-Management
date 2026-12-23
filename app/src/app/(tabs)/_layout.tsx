import { Tabs } from 'expo-router';
import { colors, Icon } from '../../ui/components';

const TABS = [
  { name: 'index', title: 'Documents', icon: 'folder-outline', on: 'folder' },
  { name: 'vehicles', title: 'Vehicles', icon: 'car-outline', on: 'car' },
  { name: 'fds', title: 'FDs', icon: 'bank-outline', on: 'bank' },
  { name: 'reminders', title: 'Reminders', icon: 'bell-outline', on: 'bell' },
  { name: 'settings', title: 'Settings', icon: 'cog-outline', on: 'cog' },
];

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, sceneStyle: { backgroundColor: colors.bg } }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name} name={tab.name}
          options={{ title: tab.title, tabBarIcon: ({ color, focused }) => <Icon name={focused ? tab.on : tab.icon} color={color as string} size={24} /> }} />
      ))}
    </Tabs>
  );
}
