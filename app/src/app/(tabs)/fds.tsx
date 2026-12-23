import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { cycle, formatInr, isoDay } from '../../lib/fd';
import { useApp } from '../../ui/AppContext';
import { Button, Chip, Empty, Hero, Screen, s } from '../../ui/components';
import { FdCard } from '../../ui/FdCard';

export default function FixedDeposits() {
  const { items } = useApp();
  const [showMatured, setShowMatured] = useState(false);
  const today = isoDay(new Date());
  const all = items.filter((i) => i.data.fd).map((item) => ({ item, now: cycle(item.data.fd!, today) }));
  const active = all.filter((x) => !x.now.matured);
  const matured = all.filter((x) => x.now.matured);
  const sum = (key: 'principal' | 'maturity' | 'interest') => active.reduce((total, x) => total + x.now[key], 0);
  const shown = (showMatured ? matured : active).sort((a, b) => a.now.end.localeCompare(b.now.end));

  return (
    <Screen>
      <Hero
        tone="money" icon="bank-outline" title="Invested in active FDs" value={formatInr(sum('principal'))}
        stats={[
          { label: 'At maturity', value: formatInr(sum('maturity')) },
          { label: 'Interest', value: formatInr(sum('interest')) },
        ]} />
      <Button icon="piggy-bank" title="Add fixed deposit" onPress={() => router.push('/fd-edit')} />
      <View style={s.wrap}>
        <Chip icon="trending-up" label={`Active (${active.length})`} on={!showMatured} onPress={() => setShowMatured(false)} />
        <Chip icon="check-decagram" label={`Matured (${matured.length})`} on={showMatured} onPress={() => setShowMatured(true)} />
      </View>
      {shown.map(({ item }) => <FdCard key={item.id} item={item} onOpen={() => router.push(`/item/${item.id}`)} />)}
      {!shown.length && (
        <Empty icon="piggy-bank-outline" text={showMatured ? 'No matured deposits.' : 'Add an FD to watch it grow towards maturity.'} />
      )}
    </Screen>
  );
}
