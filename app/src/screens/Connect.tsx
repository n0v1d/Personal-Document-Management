import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { checkServer, signIn } from '../data/remote';
import { buildServerUrl, isInsecure } from '../lib/url';
import { useApp } from '../ui/AppContext';
import { Art, Button, Field, Screen, s, showError } from '../ui/components';

export function Connect() {
  const app = useApp();
  const [address, setAddress] = useState('');
  const [port, setPort] = useState('8080');
  const [server, setServer] = useState<{ url: string; needsSetup: boolean } | null>(null);
  const [form, setForm] = useState({ setupToken: '', name: '', username: '', password: '' });
  const [busy, setBusy] = useState(false);

  const input = (field: keyof typeof form) => ({
    value: form[field],
    onChangeText: (v: string) => setForm((f) => ({ ...f, [field]: v })),
    autoCapitalize: 'none' as const,
  });

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  const probe = (url: string) => run(async () => setServer({ url, ...(await checkServer(url)) }));

  function find() {
    const url = buildServerUrl(address, port);
    if (!url) return Alert.alert('Check the address', 'Enter something like 192.168.1.10 or https://vault.example.com, and a port.');
    if (!isInsecure(url)) return probe(url);
    Alert.alert(
      'Not encrypted',
      'This is a public address without HTTPS. Your password and documents could be read on the way.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Connect anyway', style: 'destructive', onPress: () => probe(url) }],
    );
  }

  const submit = () => run(async () => {
    const path = server!.needsSetup ? '/setup' : '/login';
    await app.connected(await signIn(server!.url, path, form));
  });

  return (
    <SafeAreaView style={s.flex}>
      <Screen>
        <Art compact icon="server-network" chips={[{ icon: 'cloud-lock', label: 'Your cloud' }, { icon: 'account-group', label: 'Your family' }]} />
        <Text style={s.title}>Connect to your server</Text>
        {!server ? (
          <>
            <Field icon="web" label="Server address" placeholder="192.168.1.10" value={address} onChangeText={setAddress} autoCapitalize="none" keyboardType="url" />
            <Field icon="ethernet" label="Port (leave empty for a normal web address)" value={port} onChangeText={setPort} keyboardType="number-pad" />
            <Button icon="connection" title="Connect" busy={busy} onPress={find} />
            <Button kind="secondary" icon="cellphone-lock" title="Use offline instead" onPress={() => app.useOffline().catch(showError)} />
          </>
        ) : (
          <>
            <Text style={s.dim}>{server.url}</Text>
            {server.needsSetup && (
              <>
                <Text style={s.body}>This server is new. Create the admin account.</Text>
                <Field icon="key-variant" label="Setup code (from the server logs)" {...input('setupToken')} />
                <Field icon="account" label="Your name" {...input('name')} autoCapitalize="words" />
              </>
            )}
            <Field icon="at" label="Username" {...input('username')} />
            <Field icon="lock-outline" label={server.needsSetup ? 'Password (8 characters or more)' : 'Password'} {...input('password')} secureTextEntry />
            <Button icon="login" title={server.needsSetup ? 'Create admin account' : 'Sign in'} busy={busy} onPress={submit} />
            <Button kind="secondary" icon="swap-horizontal" title="Different server" onPress={() => setServer(null)} />
          </>
        )}
      </Screen>
    </SafeAreaView>
  );
}
