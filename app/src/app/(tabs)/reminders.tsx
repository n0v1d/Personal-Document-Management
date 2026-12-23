import { router } from 'expo-router';
import { Text } from 'react-native';
import { category } from '../../lib/categories';
import { describeDays, formatDate, upcoming } from '../../lib/expiry';
import { useApp } from '../../ui/AppContext';
import { Empty, expiryTone, Row, Screen, s } from '../../ui/components';

export default function Reminders() {
  const { items } = useApp();
  const all = upcoming(items);
  return (
    <Screen>
      {!!all.length && <Text style={s.dim}>You are notified 30, 7 and 1 day before, and on the day, at 9 am.</Text>}
      {all.map(({ item, entry, days }) => (
        <Row
          key={`${item.id}-${entry.id}`}
          icon={item.kind === 'vehicle' ? 'car-outline' : category(item.data.category).icon}
          title={`${entry.label} · ${item.data.title}`}
          subtitle={`${formatDate(entry.date)} · ${describeDays(days)}`} tone={expiryTone(days)}
          onPress={() => router.push(`/item/${item.id}`)} />
      ))}
      {!all.length && <Empty icon="bell-sleep-outline" text="No expiry dates yet. Add one to a document or vehicle." />}
    </Screen>
  );
}
