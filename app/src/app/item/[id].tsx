import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { category } from '../../lib/categories';
import { describeDays, formatDate, upcoming } from '../../lib/expiry';
import { useApp } from '../../ui/AppContext';
import { FdCard } from '../../ui/FdCard';
import { Button, confirm, expiryTone, Heading, Hero, Row, Screen, s, showError } from '../../ui/components';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, backend, refresh, mode } = useApp();
  const [reveal, setReveal] = useState(false);
  const item = items.find((i) => i.id === id);
  if (!item) return <Screen><Text style={s.body}>This item is no longer available.</Text></Screen>;

  const { data } = item;
  const isVehicle = item.kind === 'vehicle';
  const sensitive = data.category === 'aadhaar' || data.category === 'pan' || data.category === 'passport';
  const number = data.number && sensitive && !reveal ? `•••• ${data.number.slice(-4)}` : data.number;
  const linked = items.filter((i) => i.data.vehicleId === item.id);
  const vehicle = items.find((i) => i.id === data.vehicleId);

  const remove = () => confirm(
    `Delete ${data.title}?`,
    isVehicle ? 'Its documents are kept. This cannot be undone.' : 'The document and its files are permanently deleted.',
    'Delete',
    async () => {
      try {
        await backend!.remove(item.id);
        router.back();
        await refresh();
      } catch (err) {
        showError(err);
      }
    });

  return (
    <Screen>
      <Stack.Screen options={{ title: data.fd ? 'Fixed deposit' : isVehicle ? 'Vehicle' : category(data.category).label }} />
      {data.fd ? <FdCard item={item} expanded /> : <Hero tone={isVehicle ? 'vehicles' : 'brand'} icon={isVehicle ? 'car-side' : category(data.category).icon} title={isVehicle ? 'Vehicle' : category(data.category).label} value={data.title} />}
      {!!number && (
        <Pressable accessibilityRole="button" onPress={() => setReveal(!reveal)} style={s.card}>
          <Text style={s.label}>{data.fd ? 'FD number' : isVehicle ? 'Registration number' : 'Number'}</Text>
          <Text style={[s.heading, { marginTop: 0 }]} selectable={!sensitive || reveal}>{number}</Text>
          {sensitive && <Text style={s.dim}>Tap to {reveal ? 'hide' : 'show'}</Text>}
        </Pressable>
      )}
      {!!data.notes && <View style={s.card}><Text style={s.body}>{data.notes}</Text></View>}
      {vehicle && <Row icon="car-outline" title={vehicle.data.title} onPress={() => router.push(`/item/${vehicle.id}`)} />}

      {upcoming([item]).filter((u) => u.entry.id !== 'fd').map(({ entry, days }) => (
        <Row key={entry.id} icon="calendar-clock" title={entry.label} subtitle={`${formatDate(entry.date)} · ${describeDays(days)}`} tone={expiryTone(days)} />
      ))}

      {!!item.files.length && <Heading icon="paperclip" title="Files" />}
      {item.files.map((f) => (
        <Row
          key={f.id} icon={f.mime.startsWith('image/') ? 'image-outline' : 'file-pdf-box'} title={f.name}
          subtitle={`${Math.ceil(f.size / 1024)} KB`} onPress={() => router.push(`/view/${f.id}?itemId=${item.id}`)} />
      ))}

      {isVehicle && (
        <>
          <Heading icon="folder" title="Documents" />
          {linked.map((d) => (
            <Row key={d.id} icon={d.data.fd ? 'bank-outline' : category(d.data.category).icon} title={d.data.title} onPress={() => router.push(`/item/${d.id}`)} />
          ))}
          {item.canEdit && (
            <Button kind="secondary" icon="plus" title="Add vehicle document" onPress={() => router.push(`/edit?vehicleId=${item.id}`)} />
          )}
        </>
      )}

      {item.canEdit && <Button icon="pencil-outline" title="Edit" onPress={() => router.push(data.fd ? `/fd-edit?id=${item.id}` : `/edit?id=${item.id}`)} />}
      {mode === 'server' && item.canManage && (
        <Button kind="secondary" icon="account-multiple-outline" title="Who can see this" onPress={() => router.push(`/share/${item.id}`)} />
      )}
      {item.canManage && <Button kind="danger" icon="delete-outline" title="Delete" onPress={remove} />}
    </Screen>
  );
}
