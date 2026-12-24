import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import type { NewFile } from '../data/backend';
import { formatDate, parseDate } from '../lib/expiry';
import { COMPOUNDING, cycle, formatInr, isoDay } from '../lib/fd';
import { pickFiles, type Source } from '../lib/pickFiles';
import type { Compounding, Fd, ItemData } from '../lib/types';
import { useApp } from '../ui/AppContext';
import { Button, Chip, Field, Heading, Hero, Icon, Row, Screen, s, showError } from '../ui/components';
import { DateField } from '../ui/DateField';
import { useDraft } from '../ui/useDraft';

export default function EditFd() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { items, backend, refresh } = useApp();
  const [savedId, setSavedId] = useState(params.id);
  const existing = items.find((i) => i.id === savedId);
  const stored = existing?.data.fd;
  // A renewed FD is edited as it stands today: its current amount and start date.
  const [current] = useState(() => stored && cycle(stored, isoDay(new Date())));
  const initial = {
    principal: current ? String(current.principal) : '',
    rate: stored ? String(stored.rate) : '',
    start: formatDate(current?.start ?? isoDay(new Date())),
    months: stored ? String(stored.months) : '12',
    days: stored?.days ? String(stored.days) : '',
    compounding: (stored?.compounding ?? 'quarterly') as Compounding,
    autoRenew: stored?.autoRenew ?? false,
  };

  const form = useDraft(`fd:${params.id ?? 'new'}`, () => ({
    title: existing?.data.title ?? '',
    number: existing?.data.number ?? '',
    notes: existing?.data.notes ?? '',
    terms: initial,
    pending: [] as NewFile[],
    removed: [] as string[],
  }));
  const { title, number, notes, terms, pending, removed } = form.value;
  const setTitle = form.setter('title');
  const setNumber = form.setter('number');
  const setNotes = form.setter('notes');
  const setTerms = form.setter('terms');
  const setPending = form.setter('pending');
  const setRemoved = form.setter('removed');
  const [busy, setBusy] = useState('');
  const set = (patch: Partial<typeof initial>) => setTerms((t) => ({ ...t, ...patch }));

  function read(): Fd | string {
    const principal = Number(terms.principal.replace(/[,\s₹]/g, ''));
    const rate = Number(terms.rate.replace('%', ''));
    const months = Number(terms.months || 0);
    const days = Number(terms.days || 0);
    const start = parseDate(terms.start);
    if (!(principal > 0 && principal <= 1e11)) return 'Enter the amount deposited.';
    if (!(rate > 0 && rate <= 30)) return 'Enter the interest rate, between 0 and 30 percent a year.';
    if (!Number.isInteger(months) || !Number.isInteger(days) || months < 0 || days < 0 || months + days === 0 || months > 600 || days > 3650) {
      return 'Enter how long the deposit runs, in whole months and days.';
    }
    if (!start) return 'Choose the start date.';
    return { principal, rate, start, months, days, compounding: terms.compounding, autoRenew: terms.autoRenew };
  }

  const draft = read();
  const preview = typeof draft === 'string' ? null : cycle(draft, isoDay(new Date()));

  async function attach(source: Source) {
    setBusy('files');
    try {
      const picked = await pickFiles(source);
      setPending((all) => [...all, ...picked.files]);
    } catch (err) {
      showError(err);
    } finally {
      setBusy('');
    }
  }

  async function save() {
    if (!title.trim()) return Alert.alert('Which bank is this with?');
    if (typeof draft === 'string') return Alert.alert('Check the deposit', draft);
    // Leave the original terms alone when only the name or notes changed, so the renewal history stays exact.
    const unchanged = stored && JSON.stringify(terms) === JSON.stringify(initial);
    const fd: Fd = unchanged ? stored : { ...draft, renewals: current?.renewals ?? 0 };
    const data: ItemData = {
      ...existing?.data, title: title.trim(), category: 'fd', number: number.trim(), notes: notes.trim(),
      dates: existing?.data.dates ?? [], fd,
    };
    setBusy('save');
    try {
      let id = savedId;
      if (id) await backend!.update(id, data);
      else {
        id = (await backend!.create('document', data)).id;
        setSavedId(id);
      }
      for (const fileId of removed) {
        await backend!.removeFile(fileId);
        setRemoved((all) => all.filter((f) => f !== fileId));
      }
      for (const file of pending) {
        await backend!.addFile(id, file);
        setPending((all) => all.filter((f) => f !== file));
      }
      await refresh();
      form.close();
    } catch (err) {
      await refresh();
      showError(err);
    } finally {
      setBusy('');
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: params.id ? 'Edit fixed deposit' : 'Add fixed deposit' }} />
      <Field icon="bank" label="Bank" placeholder="State Bank of India" value={title} onChangeText={setTitle} autoCorrect />
      <Field icon="currency-inr" label="Amount (₹)" placeholder="100000" value={terms.principal} keyboardType="decimal-pad"
        onChangeText={(principal) => set({ principal })} />
      <Field icon="percent" label="Interest rate (% a year)" placeholder="7.1" value={terms.rate} keyboardType="decimal-pad"
        onChangeText={(rate) => set({ rate })} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={s.flex}>
          <Field icon="calendar-month" label="Months" value={terms.months} keyboardType="number-pad" onChangeText={(months) => set({ months })} />
        </View>
        <View style={s.flex}>
          <Field icon="calendar-today" label="Extra days" placeholder="0" value={terms.days} keyboardType="number-pad" onChangeText={(days) => set({ days })} />
        </View>
      </View>
      <DateField icon="calendar-start" label="Start date" value={terms.start} onChange={(start) => set({ start })} />
      <Text style={s.label}>Interest is added</Text>
      <View style={s.wrap}>
        {COMPOUNDING.map((c) => (
          <Chip key={c.id} label={c.label} on={terms.compounding === c.id} onPress={() => set({ compounding: c.id })} />
        ))}
      </View>
      <Row
        icon="autorenew" color="#087F5B" title="Auto-renew"
        subtitle="At maturity, reinvest everything for the same period at the same rate."
        right={<Switch value={terms.autoRenew} onValueChange={(autoRenew) => set({ autoRenew })} />} />

      {preview && (
        <Hero
          tone="money" icon="cash-multiple" title="Estimated maturity amount" value={formatInr(preview.maturity)}
          stats={[
            { label: 'Interest', value: formatInr(preview.interest) },
            { label: preview.matured ? 'Matured on' : 'Matures on', value: formatDate(preview.end) },
          ]} />
      )}
      <Text style={s.dim}>Your bank’s figure can differ slightly because of rounding, day counting and tax (TDS).</Text>

      <Field icon="pound" label="FD number" value={number} onChangeText={setNumber} autoCapitalize="characters" />
      <Field icon="note-text-outline" label="Notes (nominee, branch…)" value={notes} onChangeText={setNotes} multiline autoCorrect />

      <Heading icon="receipt" title="FD receipt" color="#087F5B" />
      <View style={s.wrap}>
        <Chip icon="camera" label="Camera" onPress={() => attach('camera')} />
        <Chip icon="image" label="Photos" onPress={() => attach('photos')} />
        <Chip icon="file-pdf-box" label="PDF or file" onPress={() => attach('files')} />
      </View>
      {existing?.files.filter((file) => !removed.includes(file.id)).map((file) => (
        <Row key={file.id} icon="paperclip" title={file.name} right={
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} hitSlop={12}
            onPress={() => setRemoved((all) => [...all, file.id])}>
            <Icon name="close" />
          </Pressable>
        } />
      ))}
      {pending.map((file, i) => (
        <Row key={i} icon="paperclip" title={file.name} subtitle="Not saved yet" right={
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} hitSlop={12}
            onPress={() => setPending((all) => all.filter((x) => x !== file))}>
            <Icon name="close" />
          </Pressable>
        } />
      ))}
      <Button icon="content-save" title="Save" busy={busy === 'save'} disabled={busy === 'files'} onPress={save} />
    </Screen>
  );
}
