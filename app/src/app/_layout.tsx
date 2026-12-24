import { Stack } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Connect } from '../screens/Connect';
import { Lock } from '../screens/Lock';
import { Onboarding } from '../screens/Onboarding';
import { AppProvider, useApp } from '../ui/AppContext';
import { colors } from '../ui/components';

export default function RootLayout() {
  useEffect(() => {
    // Off in development so screenshots can be used while debugging.
    if (__DEV__) return;
    ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    if (Platform.OS === 'ios') ScreenCapture.enableAppSwitcherProtectionAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <Gate />
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** Nothing behind the lock is even mounted until the vault is open. */
function Gate() {
  const { phase } = useApp();
  if (phase === 'loading') return <ActivityIndicator style={{ flex: 1 }} />;
  if (phase === 'onboarding') return <Onboarding />;
  if (phase === 'locked') return <Lock />;
  if (phase === 'connect') return <Connect />;
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, contentStyle: { backgroundColor: colors.bg }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
      <Stack.Screen name="item/[id]" options={{ title: '' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit' }} />
      <Stack.Screen name="fd-edit" options={{ title: 'Fixed deposit' }} />
      <Stack.Screen name="view/[fileId]" options={{ title: 'File' }} />
      <Stack.Screen name="share/[id]" options={{ title: 'Who can see this' }} />
      <Stack.Screen name="users" options={{ title: 'Family members' }} />
      <Stack.Screen name="recovery" options={{ title: 'Security questions' }} />
      <Stack.Screen name="pin" options={{ title: 'Change PIN' }} />
      <Stack.Screen name="backup" options={{ title: 'Backup and restore' }} />
    </Stack>
  );
}
