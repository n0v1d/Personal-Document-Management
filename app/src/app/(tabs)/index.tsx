import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { CATEGORIES, category } from '../../lib/categories';
import { describeDue, upcoming } from '../../lib/expiry';
import { search } from '../../lib/search';
import { useApp } from '../../ui/AppContext';
import { Button, Chip, Empty, expiryTone, Field, Hero, Row, Screen, s } from '../../ui/components';

export default function Documents() {
  const { items, loadError, loading, refresh } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');

  const documents = items.filter((i) => i.kind === 'document' && !i.data.fd);
  const soon = upcoming(items).filter((u) => u.days <= 30).length;
  // Fixed deposits have their own tab, but a search should still find them.
  const searchable = query.trim() ? items.filter((i) => i.kind === 'document') : documents;
  const shown = search(searchable, query).filter((i) => !filter || i.data.category === filter);

  return (
    <Screen>
      <Hero
        icon="folder-lock-outline" title="Your family vault"
        stats={[
          { label: 'Documents', value: documents.length },
          { label: 'Vehicles', value: items.filter((i) => i.kind === 'vehicle').length },
          { label: 'Due in 30 days', value: soon },
        ]} />
      <Field label="Search" placeholder="Name, number, text inside a scan…" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="All" on={!filter} onPress={() => setFilter('')} />
        {CATEGORIES.map((c) => <Chip key={c.id} color={c.color} label={c.label} on={filter === c.id} onPress={() => setFilter(c.id)} />)}
      </ScrollView>
      <Button icon="plus" title="Add document" onPress={() => router.push('/edit')} />
      {!!loadError && (
        <View style={s.card}>
          <Text style={s.body}>{loadError}</Text>
          <Button kind="secondary" title="Try again" busy={loading} onPress={refresh} />
        </View>
      )}
      {shown.map((item) => {
        const next = upcoming([item])[0];
        return (
          <Row
            key={item.id} icon={item.data.fd ? 'bank-outline' : category(item.data.category).icon} color={item.data.fd ? '#087F5B' : category(item.data.category).color} title={item.data.title}
            subtitle={next ? `${next.entry.label} ${describeDue(next.entry, next.days)}` : category(item.data.category).label}
            tone={next && expiryTone(next.days)}
            onPress={() => router.push(`/item/${item.id}`)} />
        );
      })}
      {!shown.length && !loading && !loadError && (
        <Empty icon="file-search-outline" text={documents.length ? 'Nothing matches your search.' : 'No documents yet. Add your first one.'} />
      )}
    </Screen>
  );
}
