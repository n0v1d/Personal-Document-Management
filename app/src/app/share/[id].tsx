import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { Share } from '../../lib/types';
import { useApp } from '../../ui/AppContext';
import { Button, Chip, Screen, s, showError } from '../../ui/components';

export default function ShareItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, remote, refresh, session } = useApp();
  const item = items.find((i) => i.id === id);
  const [shares, setShares] = useState<Share[]>(item?.shares ?? []);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    remote?.family().then(setPeople, showError);
  }, []);

  const set = (userId: string, permission?: Share['permission']) =>
    setShares((all) => [...all.filter((x) => x.userId !== userId), ...(permission ? [{ userId, permission }] : [])]);

  async function save() {
    setBusy(true);
    try {
      await remote!.setShares(id, shares);
      await refresh();
      router.back();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  const others = people.filter((p) => p.id !== item?.ownerId && p.id !== session?.user.id);
  return (
    <Screen>
      <Text style={s.dim}>The owner and admins always have access.</Text>
      {[{ id: '*', name: 'Everyone in the family' }, ...others].map((p) => {
        const current = shares.find((x) => x.userId === p.id)?.permission;
        return (
          <View key={p.id} style={s.card}>
            <Text style={s.rowTitle}>{p.name}</Text>
            <View style={s.wrap}>
              <Chip label="No access" on={!current} onPress={() => set(p.id)} />
              <Chip label="Can view" on={current === 'view'} onPress={() => set(p.id, 'view')} />
              <Chip label="Can edit" on={current === 'edit'} onPress={() => set(p.id, 'edit')} />
            </View>
          </View>
        );
      })}
      <Button title="Save" busy={busy} onPress={save} />
    </Screen>
  );
}
