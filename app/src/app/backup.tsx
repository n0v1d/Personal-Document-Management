import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Platform, Text } from 'react-native';
import type { LocalBackend } from '../data/local';
import { isoDay } from '../lib/fd';
import { holdLock } from '../security/autolock';
import { tempDir, useApp } from '../ui/AppContext';
import { Button, Field, Heading, Screen, s, showError } from '../ui/components';

export default function Backup() {
  const { backend, refresh } = useApp();
  const local = backend as LocalBackend | null;
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [busy, setBusy] = useState('');

  async function run(name: string, task: () => Promise<void>) {
    setBusy(name);
    // Lets the spinner appear before the slow work of turning the password into a key starts.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await task();
    } catch (err) {
      showError(err);
    } finally {
      setBusy('');
    }
  }

  const save = () => run('save', async () => {
    tempDir().create({ intermediates: true, idempotent: true });
    const name = `Kagzat backup ${isoDay(new Date())}.kagzat`;
    const out = new File(tempDir(), name);
    await local!.backup(out, password);
    if (Platform.OS === 'android') {
      // Android's share sheet often has no "save to phone", so ask for a folder instead.
      const folder = await holdLock(() => Directory.pickDirectoryAsync()).catch(() => null);
      if (!folder) return;
      await folder.createFile(name, 'application/octet-stream').write(await out.bytes());
      out.delete();
      Alert.alert('Backup saved', 'Keep a copy somewhere other than this phone, such as your computer or cloud drive.');
    } else {
      await holdLock(() => Sharing.shareAsync(out.uri, { mimeType: 'application/octet-stream' }));
    }
    setPassword('');
    setRepeat('');
  });

  const load = () => run('load', async () => {
    const picked = await holdLock(() => DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true }));
    const asset = picked.assets?.[0];
    if (!asset) return;
    const source = new File(asset.uri);
    try {
      const added = await local!.restore(source, restorePassword);
      await refresh();
      setRestorePassword('');
      Alert.alert('Backup restored', added ? `${added} item${added === 1 ? '' : 's'} added.` : 'Everything in it was already here.');
    } finally {
      if (source.uri.startsWith(Paths.cache.uri) && source.exists) source.delete();
    }
  });

  return (
    <Screen>
      <Heading icon="cloud-upload-outline" title="Back up" />
      <Text style={s.body}>
        Saves all your documents and files into one encrypted file. You need the password to restore it, and nobody
        can recover a forgotten one.
      </Text>
      <Field label="Backup password (8 characters or more)" icon="lock-outline" secureTextEntry autoCapitalize="none" value={password} onChangeText={setPassword} />
      <Field label="Repeat password" icon="lock-check-outline" secureTextEntry autoCapitalize="none" value={repeat} onChangeText={setRepeat} />
      {!!repeat && repeat !== password && <Text style={s.error}>The passwords do not match.</Text>}
      <Button icon="content-save" title="Create backup" busy={busy === 'save'} disabled={!!busy || password.length < 8 || repeat !== password} onPress={save} />

      <Heading icon="restore" title="Restore" color="#087F5B" />
      <Text style={s.body}>Adds what is in a backup to this phone. Nothing already here is changed or removed.</Text>
      <Field label="Password of the backup" icon="lock-outline" secureTextEntry autoCapitalize="none" value={restorePassword} onChangeText={setRestorePassword} />
      <Button kind="secondary" icon="file-upload-outline" title="Choose backup file" busy={busy === 'load'} disabled={!!busy || !restorePassword} onPress={load} />
    </Screen>
  );
}
