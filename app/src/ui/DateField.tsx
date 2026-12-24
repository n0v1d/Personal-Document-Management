import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MONTHS, monthGrid, WEEKDAYS, YEARS_PER_PAGE, yearPage } from '../lib/calendar';
import { formatDate, parseDate, toDate } from '../lib/expiry';
import { isoDay } from '../lib/fd';
import { Button, colors, Icon, s } from './components';

/** A date input that opens a calendar. Takes and returns DD/MM/YYYY, or '' for no date. */
export function DateField({ label, value, onChange, icon = 'calendar' }: {
  label: string; value: string; onChange: (value: string) => void; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.gap4}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || 'not set'}`} onPress={() => setOpen(true)}
        style={[s.inputBox, c.field]}>
        <Icon name={icon} size={20} />
        <Text style={[c.value, !value && { color: '#98A2B3' }]}>{value || 'Choose a date'}</Text>
        <Icon name="chevron-down" color={colors.dim} />
      </Pressable>
      {open && <Calendar value={value} onClose={() => setOpen(false)} onPick={(v) => { onChange(v); setOpen(false); }} />}
    </View>
  );
}

function Calendar({ value, onPick, onClose }: { value: string; onPick: (value: string) => void; onClose: () => void }) {
  const selected = parseDate(value);
  const today = isoDay(new Date());
  const start = toDate(selected ?? today);
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const [page, setPage] = useState(yearPage(start.getFullYear()));

  // The arrows move by whatever is on screen: a month, a year, or a page of years.
  function step(by: number) {
    if (view === 'years') return setPage((p) => p + by * YEARS_PER_PAGE);
    if (view === 'months') return setYear((y) => y + by);
    const next = new Date(year, month + by, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  }

  const arrow = (by: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={by < 0 ? 'Previous' : 'Next'} hitSlop={8} onPress={() => step(by)} style={c.arrow}>
      <Icon name={by < 0 ? 'chevron-left' : 'chevron-right'} size={26} />
    </Pressable>
  );
  const title = (text: string, to: 'months' | 'years') => (
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${to === 'months' ? 'month' : 'year'}, now ${text}`}
      onPress={() => { setPage(yearPage(year)); setView(view === to ? 'days' : to); }}
      style={[c.title, view === to && { backgroundColor: colors.primary }]}>
      <Text style={[c.titleText, view === to && { color: '#fff' }]}>{text}</Text>
      <Icon name="menu-down" size={18} color={view === to ? '#fff' : colors.navy} />
    </Pressable>
  );
  const option = (key: string | number, text: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{ selected: on }} onPress={onPress}
      style={[c.option, on && c.on]}>
      <Text style={[c.cellText, on && c.onText]}>{text}</Text>
    </Pressable>
  );

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={c.backdrop}>
        <Pressable accessibilityLabel="Close calendar" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={c.sheet}>
          <View style={c.header}>
            {arrow(-1)}
            <View style={c.titles}>
              {view === 'years'
                ? <Text style={c.titleText}>{page} – {page + YEARS_PER_PAGE - 1}</Text>
                : <>{title(MONTHS[month], 'months')}{title(String(year), 'years')}</>}
            </View>
            {arrow(1)}
          </View>

          <View style={c.body}>
            {view === 'days' && (
              <View style={c.grid}>
                {WEEKDAYS.map((d) => <View key={d} style={c.day}><Text style={s.label}>{d}</Text></View>)}
                {monthGrid(year, month).map((day, i) => {
                  if (!day) return <View key={i} style={c.day} />;
                  const iso = isoDay(new Date(year, month, day));
                  const on = iso === selected;
                  return (
                    <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${day} ${MONTHS[month]} ${year}`}
                      accessibilityState={{ selected: on }} onPress={() => onPick(formatDate(iso))} style={c.day}>
                      <View style={[c.dot, iso === today && c.today, on && c.on]}>
                        <Text style={[c.cellText, on && c.onText]}>{day}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {view === 'months' && (
              <View style={c.grid}>
                {MONTHS.map((name, i) => option(name, name.slice(0, 3), i === month, () => { setMonth(i); setView('days'); }))}
              </View>
            )}
            {view === 'years' && (
              <View style={c.grid}>
                {Array.from({ length: YEARS_PER_PAGE }, (_, i) => page + i).map((y) =>
                  option(y, String(y), y === year, () => { setYear(y); setView('months'); }))}
              </View>
            )}
          </View>

          <Button kind="secondary" title="Cancel" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const c = StyleSheet.create({
  field: { padding: 12, gap: 10, minHeight: 48 },
  value: { flex: 1, fontSize: 16, color: colors.text },
  backdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(15, 32, 51, 0.45)' },
  sheet: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 12, width: '100%', maxWidth: 380, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.soft },
  titleText: { fontSize: 16, fontWeight: '700', color: colors.navy },
  body: { minHeight: 290, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: colors.primary },
  option: { width: '25%', height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.primary },
  onText: { color: '#fff', fontWeight: '700' },
  cellText: { fontSize: 15, color: colors.text },
});
