import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { describeDays, formatDate } from '../lib/expiry';
import { COMPOUNDING, cycle, formatInr, formatTerm, isoDay } from '../lib/fd';
import type { Item } from '../lib/types';
import { colors, Icon, s } from './components';

/** Green while there is time, amber in the last 30 days, blue once it has matured and is waiting. */
const barColors = (matured: boolean, daysLeft: number) =>
  matured ? (['#1C7ED6', '#4C6EF5'] as const) : daysLeft <= 30 ? (['#F08C00', '#E8590C'] as const) : (['#2F9E44', '#20C997'] as const);

export function FdCard({ item, expanded = false, onOpen }: { item: Item; expanded?: boolean; onOpen?: () => void }) {
  const fd = item.data.fd!;
  const now = cycle(fd, isoDay(new Date()));
  const [open, setOpen] = useState(expanded);
  const fill = useRef(new Animated.Value(0)).current;
  const percent = Math.floor(now.progress * 100);

  useEffect(() => {
    Animated.timing(fill, { toValue: now.progress, duration: 900, useNativeDriver: false }).start();
  }, [now.progress]);

  const detail = (label: string, value: string) => (
    <View style={f.detail} key={label}>
      <Text style={s.dim}>{label}</Text>
      <Text style={f.detailValue}>{value}</Text>
    </View>
  );

  return (
    <View style={s.card}>
    {/* The link below is a sibling, so screen readers can reach it. */}
    <Pressable
      accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel={`${item.data.title}, ${percent}% of term complete, ${formatInr(now.maturity)} at maturity`}
      onPress={() => setOpen(!open)} style={f.summary}>
      <View style={f.line}>
        <View style={f.grow}>
          <Text style={s.rowTitle} numberOfLines={1}>{item.data.title}</Text>
          <Text style={s.dim}>{formatInr(now.principal)} at {fd.rate}% · {formatTerm(fd.months, fd.days)}</Text>
        </View>
        {fd.autoRenew && (
          <View style={f.tag}>
            <Icon name="autorenew" size={14} color="#087F5B" />
            <Text style={f.tagText}>Auto</Text>
          </View>
        )}
      </View>

      <View style={f.track}>
        <Animated.View style={[f.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
          <LinearGradient
            colors={barColors(now.matured, now.daysLeft)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={f.grow} />
        </Animated.View>
      </View>

      <View style={f.line}>
        <Text style={[s.dim, f.grow]}>{now.matured ? 'Matured' : `${percent}% · ${now.daysLeft} days left`}</Text>
        <Text style={f.amount}>{formatInr(now.maturity)}</Text>
      </View>

      {open && (
        <View style={f.details}>
          {detail('Deposited', formatInr(now.principal))}
          {detail('Interest', `+ ${formatInr(now.interest)}`)}
          {detail('At maturity', formatInr(now.maturity))}
          {detail('Started', formatDate(now.start))}
          {detail(fd.autoRenew ? 'Renews' : 'Matures', `${formatDate(now.end)} (${now.matured ? 'matured' : describeDays(now.daysLeft)})`)}
          {detail('Interest type', COMPOUNDING.find((c) => c.id === fd.compounding)!.label)}
          {now.renewals > 0 && detail('Renewed', `${now.renewals} time${now.renewals === 1 ? '' : 's'}`)}
        </View>
      )}
    </Pressable>
    {open && onOpen && (
      <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={8}>
        <Text style={f.link}>Open, edit or share</Text>
      </Pressable>
    )}
    </View>
  );
}

const f = StyleSheet.create({
  summary: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E6FCF5', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { color: '#087F5B', fontSize: 12, fontWeight: '700' },
  track: { height: 14, borderRadius: 7, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7, overflow: 'hidden' },
  amount: { fontSize: 17, fontWeight: '800', color: colors.text },
  details: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 6 },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  detailValue: { fontSize: 13, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  link: { color: colors.primary, fontWeight: '700', paddingTop: 6 },
});
