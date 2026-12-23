import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { CATEGORIES, category } from '../../lib/categories';
import { describeDays, upcoming } from '../../lib/expiry';
import { search } from '../../lib/search';
import { useApp } from '../../ui/AppContext';
import { Button, Chip, Empty, expiryTone, Field, Row, Screen, s } from '../../ui/components';

export default function Documents() {
  const { items, loadError, loading, refresh } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');

  const documents = items.filter((i) => i.kind === 'document');
  const shown = search(documents, query).filter((i) => !filter || i.data.category === filter);

  return (
    <Screen>
      <Field label="Search" placeholder="Name, number, text inside a scan…" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="All" on={!filter} onPress={() => setFilter('')} />
        {CATEGORIES.map((c) => <Chip key={c.id} label={c.label} on={filter === c.id} onPress={() => setFilter(c.id)} />)}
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
            key={item.id} icon={category(item.data.category).icon} title={item.data.title}
            subtitle={next ? `${next.entry.label} ${describeDays(next.days)}` : category(item.data.category).label}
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
