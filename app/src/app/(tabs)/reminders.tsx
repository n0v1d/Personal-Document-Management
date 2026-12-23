import { router } from 'expo-router';
import { Text } from 'react-native';
import { category } from '../../lib/categories';
import { describeDue, formatDate, upcoming } from '../../lib/expiry';
import { useApp } from '../../ui/AppContext';
import { Empty, expiryTone, Heading, Hero, Row, Screen, s } from '../../ui/components';

export default function Reminders() {
  const { items } = useApp();
  const all = upcoming(items);
  return (
    <Screen>
      <Hero
        tone="alerts" icon="bell-ring-outline" title="Renewals"
        stats={[
          { label: 'Expired', value: all.filter((u) => u.days < 0).length },
          { label: 'In 30 days', value: all.filter((u) => u.days >= 0 && u.days <= 30).length },
          { label: 'Later', value: all.filter((u) => u.days > 30).length },
        ]} />
      {!!all.length && <Heading icon="clock-outline" title="Coming up" color="#E8590C" />}
      {!!all.length && <Text style={s.dim}>You are notified 30, 7 and 1 day before, and on the day, at 9 am.</Text>}
      {all.map(({ item, entry, days }) => (
        <Row
          key={`${item.id}-${entry.id}`}
          icon={item.data.fd ? 'bank-outline' : item.kind === 'vehicle' ? 'car-outline' : category(item.data.category).icon}
          color={item.data.fd ? '#087F5B' : item.kind === 'vehicle' ? '#0B7285' : category(item.data.category).color}
          title={`${entry.label} · ${item.data.title}`}
          subtitle={`${formatDate(entry.date)} · ${describeDue(entry, days)}`} tone={expiryTone(days)}
          onPress={() => router.push(`/item/${item.id}`)} />
      ))}
      {!all.length && <Empty icon="bell-sleep-outline" text="No expiry dates yet. Add one to a document or vehicle." />}
    </Screen>
  );
}
