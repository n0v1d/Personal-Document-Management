import { router } from 'expo-router';
import { describeDays, upcoming } from '../../lib/expiry';
import { useApp } from '../../ui/AppContext';
import { Button, Empty, expiryTone, Row, Screen } from '../../ui/components';

export default function Vehicles() {
  const { items } = useApp();
  const vehicles = items.filter((i) => i.kind === 'vehicle');
  return (
    <Screen>
      <Button icon="plus" title="Add vehicle" onPress={() => router.push('/edit?kind=vehicle')} />
      {vehicles.map((v) => {
        const next = upcoming([v, ...items.filter((i) => i.data.vehicleId === v.id)])[0];
        return (
          <Row
            key={v.id} icon="car-outline" title={v.data.title}
            subtitle={[v.data.number, next && `${next.entry.label} ${describeDays(next.days)}`].filter(Boolean).join(' · ')}
            tone={next && expiryTone(next.days)}
            onPress={() => router.push(`/item/${v.id}`)} />
        );
      })}
      {!vehicles.length && <Empty icon="car-outline" text="Add a car or bike to track its insurance, pollution certificate and more." />}
    </Screen>
  );
}
