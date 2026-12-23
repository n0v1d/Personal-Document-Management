import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import * as vault from '../../security/vault';
import { useApp } from '../../ui/AppContext';
import { Button, confirm, Field, Row, Screen, s, showError } from '../../ui/components';

export default function Settings() {
  const app = useApp();
  const [bio, setBio] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  useEffect(() => {
    setCanBio(vault.biometricsAvailable());
    vault.biometricsEnabled().then(setBio);
  }, []);

  async function toggleBio(on: boolean) {
    try {
      await (on ? app.enableBiometrics() : vault.disableBiometrics());
      setBio(on);
    } catch (err) {
      showError(err);
    }
  }

  async function changePassword() {
    try {
      await app.remote!.changePassword(current, next);
      setCurrent('');
      setNext('');
      Alert.alert('Password changed');
    } catch (err) {
      showError(err);
    }
  }

  async function signOut() {
    await app.remote?.logout().catch(() => {});
    await app.signedOut();
  }

  return (
    <Screen>
      <Text style={s.heading}>Security</Text>
      <Row
        icon="fingerprint" title="Fingerprint / Face ID" subtitle={canBio ? undefined : 'Not set up on this phone'}
        right={<Switch value={bio} disabled={!canBio} onValueChange={toggleBio} />} />
      <Row icon="form-textbox-password" title="Change PIN" onPress={() => router.push('/pin')} />
      <Row icon="lock-outline" title="Lock now" onPress={app.lock} />

      <Text style={s.heading}>Storage</Text>
      {app.mode === 'local' ? (
        <>
          <Row icon="cellphone-lock" title="Offline, on this phone only" />
          <Text style={s.dim}>There is no backup. If you lose this phone or uninstall the app, these documents are gone.</Text>
        </>
      ) : (
        <>
          <Row icon="account-circle-outline" title={app.session?.user.name ?? ''} subtitle={app.session?.url} />
          {app.session?.user.role === 'admin' && (
            <Row icon="account-group-outline" title="Family members" subtitle="Add people and control access" onPress={() => router.push('/users')} />
          )}
          <View style={s.card}>
            <Field label="Current password" secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" />
            <Field label="New password" secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
            <Button kind="secondary" title="Change password" disabled={!current || next.length < 8} onPress={changePassword} />
          </View>
          <Button kind="secondary" title="Sign out" onPress={signOut} />
        </>
      )}
      <Button
        kind="danger" title="Erase app data"
        onPress={() => confirm(
          'Erase everything on this phone?',
          app.mode === 'local' ? 'All your documents will be permanently deleted.' : 'Documents on your server stay there.',
          'Erase', () => app.erase().catch(showError))} />
    </Screen>
  );
}
