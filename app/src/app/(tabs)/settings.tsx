import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { reminderNames, setReminderNames, syncReminders } from '../../lib/notifications';
import * as vault from '../../security/vault';
import { useApp } from '../../ui/AppContext';
import { Button, confirm, Field, Heading, Hero, Row, Screen, s, showError } from '../../ui/components';

export default function Settings() {
  const app = useApp();
  const [bio, setBio] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [names, setNames] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    setCanBio(vault.biometricsAvailable());
    vault.biometricsEnabled().then(setBio);
    reminderNames().then(setNames);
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

  async function toggleNames(on: boolean) {
    setNames(on);
    await setReminderNames(on);
    syncReminders(app.items);
  }

  const deleteAccount = () => confirm(
    'Delete your account?',
    'Your account and every document you own on the server are permanently deleted.',
    'Delete',
    async () => {
      try {
        await app.remote!.deleteAccount(password);
        await app.signedOut();
      } catch (err) {
        showError(err);
      }
    });

  async function signOut() {
    await app.remote?.logout().catch(() => {});
    await app.signedOut();
  }

  return (
    <Screen>
      <Hero icon="cog" title="Settings" value={app.mode === 'local' ? 'Offline vault' : 'Family server'} />
      <Heading icon="shield-check" title="Security" />
      <Row
        icon="fingerprint" title="Fingerprint / Face ID" subtitle={canBio ? undefined : 'Not set up on this phone'}
        right={<Switch value={bio} disabled={!canBio} onValueChange={toggleBio} />} />
      <Row icon="form-textbox-password" color="#0B7285" title="Change PIN" onPress={() => router.push('/pin')} />
      <Row icon="lock-question" color="#E8590C" title="Security questions" subtitle="Reset a forgotten PIN" onPress={() => router.push('/recovery')} />
      <Row icon="lock" color="#163A5F" title="Lock now" onPress={app.lock} />
      <Row
        icon="bell-outline" color="#E8590C" title="Names in reminders" subtitle="Anyone can read them on your locked phone"
        right={<Switch value={names} onValueChange={(on) => toggleNames(on).catch(showError)} />} />

      <Heading icon="database" title="Storage" color="#087F5B" />
      {app.mode === 'local' ? (
        <>
          <Row icon="cellphone-lock" title="Offline, on this phone only" />
          <Row icon="backup-restore" color="#087F5B" title="Backup and restore" subtitle="Save an encrypted copy of everything" onPress={() => router.push('/backup')} />
          <Text style={s.dim}>Nothing is backed up automatically. Without a backup, losing this phone or uninstalling the app loses your documents.</Text>
        </>
      ) : (
        <>
          <Row icon="account-circle-outline" title={app.session?.user.name ?? ''} subtitle={app.session?.url} />
          {app.session?.user.role === 'admin' && (
            <Row icon="account-group-outline" title="Family members" subtitle="Add people and control access" onPress={() => router.push('/users')} />
          )}
          <View style={s.card}>
            <Field label="Current password" icon="lock-outline" secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" />
            <Field label="New password" icon="lock-plus-outline" secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
            <Button kind="secondary" icon="key-change" title="Change password" disabled={!current || next.length < 8} onPress={changePassword} />
          </View>
          <Button kind="secondary" icon="logout" title="Sign out" onPress={signOut} />
          <View style={s.card}>
            <Field label="Password, to delete your account" icon="lock-outline" secureTextEntry value={password} onChangeText={setPassword} autoCapitalize="none" />
            <Button kind="danger" icon="account-remove-outline" title="Delete my account" disabled={!password} onPress={deleteAccount} />
          </View>
        </>
      )}
      <Button
        kind="danger" icon="delete-forever" title="Erase app data"
        onPress={() => confirm(
          'Erase everything on this phone?',
          app.mode === 'local' ? 'All your documents will be permanently deleted.' : 'Documents on your server stay there.',
          'Erase', () => app.erase().catch(showError))} />
    </Screen>
  );
}
