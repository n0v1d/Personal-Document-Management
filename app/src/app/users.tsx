import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { User } from '../lib/types';
import { useApp } from '../ui/AppContext';
import { Button, Chip, confirm, Field, Row, Screen, s, showError } from '../ui/components';

const EMPTY = { name: '', username: '', password: '', role: 'member' };

export default function Users() {
  const { remote, session, refresh } = useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [selected, setSelected] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [form, setForm] = useState(EMPTY);

  const load = () => remote?.users().then(setUsers, showError);
  useEffect(() => {
    load();
  }, []);

  async function run(task: () => Promise<unknown>) {
    try {
      await task();
      await load();
    } catch (err) {
      showError(err);
    }
  }

  return (
    <Screen>
      {users.map((u) => (
        <View key={u.id} style={s.gap4}>
          <Row
            icon={u.role === 'admin' ? 'shield-account-outline' : 'account-outline'} title={u.name}
            subtitle={`${u.username} · ${u.role}${u.disabled ? ' · access off' : ''}`}
            onPress={u.id === session?.user.id ? undefined : () => { setSelected(selected === u.id ? '' : u.id); setNewPassword(''); }} />
          {selected === u.id && (
            <View style={s.card}>
              <Button kind="secondary" title={u.disabled ? 'Allow access' : 'Block access'}
                onPress={() => run(() => remote!.updateUser(u.id, { disabled: !u.disabled }))} />
              <Button kind="secondary" title={u.role === 'admin' ? 'Make member' : 'Make admin'}
                onPress={() => run(() => remote!.updateUser(u.id, { role: u.role === 'admin' ? 'member' : 'admin' }))} />
              <Field label="New password" secureTextEntry value={newPassword} onChangeText={setNewPassword} autoCapitalize="none" />
              <Button kind="secondary" title="Reset password" disabled={newPassword.length < 8}
                onPress={() => run(async () => { await remote!.updateUser(u.id, { password: newPassword }); setNewPassword(''); setSelected(''); })} />
              <Button kind="danger" title="Delete account"
                onPress={() => confirm(`Delete ${u.name}?`, 'Their documents move to you. This cannot be undone.', 'Delete',
                  () => run(async () => { await remote!.deleteUser(u.id); await refresh(); }))} />
            </View>
          )}
        </View>
      ))}

      <Text style={s.heading}>Add a family member</Text>
      <Field label="Name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      <Field label="Username" value={form.username} onChangeText={(username) => setForm({ ...form, username })} autoCapitalize="none" />
      <Field label="Password (8 characters or more)" secureTextEntry value={form.password} autoCapitalize="none"
        onChangeText={(password) => setForm({ ...form, password })} />
      <View style={s.wrap}>
        <Chip label="Member" on={form.role === 'member'} onPress={() => setForm({ ...form, role: 'member' })} />
        <Chip label="Admin (sees everything)" on={form.role === 'admin'} onPress={() => setForm({ ...form, role: 'admin' })} />
      </View>
      <Button title="Add" onPress={() => run(async () => { await remote!.addUser(form); setForm(EMPTY); })} />
    </Screen>
  );
}
