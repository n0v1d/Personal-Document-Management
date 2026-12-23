import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES, category } from '../../lib/categories';
import { describeDue, upcoming } from '../../lib/expiry';
import { search } from '../../lib/search';
import * as vault from '../../security/vault';
import { useApp } from '../../ui/AppContext';
import { Button, colors, Empty, expiryTone, Field, Hero, Icon, Row, Screen, s } from '../../ui/components';

export default function Documents() {
  const { items, loadError, loading, refresh } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [noRecovery, setNoRecovery] = useState(false);

  // People who set up the app before security questions existed are invited to add them.
  useFocusEffect(useCallback(() => {
    vault.recoveryQuestions().then((ids) => setNoRecovery(!ids)).catch(() => {});
  }, []));

  const documents = items.filter((i) => i.kind === 'document' && !i.data.fd);
  const soon = upcoming(items).filter((u) => u.days <= 30).length;
  // Fixed deposits have their own tab, but a search should still find them.
  const searchable = query.trim() ? items.filter((i) => i.kind === 'document') : documents;
  const shown = search(searchable, query).filter((i) => !filter || i.data.category === filter);

  return (
    <Screen>
      <Hero
        icon="folder-lock-outline" title="Your family documents"
        stats={[
          { label: 'Documents', value: documents.length },
          { label: 'Vehicles', value: items.filter((i) => i.kind === 'vehicle').length },
          { label: 'Due in 30 days', value: soon },
        ]} />
      <Field label="Search" icon="magnify" placeholder="Name, number, text inside a scan…" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        {[{ id: '', label: 'All', icon: 'view-grid', color: colors.primary }, ...CATEGORIES].map((c) => {
          const on = filter === c.id;
          const count = c.id ? documents.filter((d) => d.data.category === c.id).length : documents.length;
          return (
            <Pressable
              key={c.id || 'all'} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`${c.label}, ${count}`} onPress={() => setFilter(c.id)}
              style={[tile.box, on && { backgroundColor: c.color }]}>
              <View style={[tile.icon, { backgroundColor: on ? 'rgba(255,255,255,0.22)' : `${c.color}1F` }]}>
                <Icon name={c.icon} size={24} color={on ? '#fff' : c.color} />
              </View>
              <Text style={[tile.label, on && { color: '#fff' }]} numberOfLines={1}>{c.label}</Text>
              <Text style={[tile.count, on && { color: '#fff' }]}>{count}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Button icon="plus-circle" title="Add document" onPress={() => router.push('/edit')} />
      {noRecovery && (
        <Row icon="lock-question" color="#E8590C" title="Set up PIN recovery" subtitle="3 security questions, in case you forget your PIN"
          onPress={() => router.push('/recovery')} />
      )}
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

const tile = StyleSheet.create({
  box: { width: 86, alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 18, backgroundColor: colors.card },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', color: colors.text },
  count: { fontSize: 11, color: colors.dim },
});
