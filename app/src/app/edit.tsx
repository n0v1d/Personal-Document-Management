import { randomUUID } from 'expo-crypto';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import type { NewFile } from '../data/backend';
import { CATEGORIES, category, VEHICLE_DATES } from '../lib/categories';
import { categorize } from '../lib/categorize';
import { formatDate, parseDate } from '../lib/expiry';
import { pickFiles, type Source } from '../lib/pickFiles';
import type { ItemData } from '../lib/types';
import { useApp } from '../ui/AppContext';
import { Button, Chip, Field, Heading, Icon, Row, Screen, s, showError } from '../ui/components';
import { DateField } from '../ui/DateField';
import { useDraft } from '../ui/useDraft';

type DateDraft = { id: string; label: string; text: string };

export default function Edit() {
  const params = useLocalSearchParams<{ id?: string; kind?: string; vehicleId?: string }>();
  const { items, backend, refresh } = useApp();
  const [savedId, setSavedId] = useState(params.id);
  const existing = items.find((i) => i.id === savedId);
  const isVehicle = (existing?.kind ?? params.kind) === 'vehicle';
  const vehicles = items.filter((i) => i.kind === 'vehicle' && i.canEdit);

  const form = useDraft(`edit:${params.id ?? `new:${params.kind ?? ''}:${params.vehicleId ?? ''}`}`, () => ({
    title: existing?.data.title ?? '',
    cat: existing?.data.category ?? (params.vehicleId || isVehicle ? 'vehicle' : 'other'),
    number: existing?.data.number ?? '',
    notes: existing?.data.notes ?? '',
    vehicleId: existing?.data.vehicleId ?? params.vehicleId,
    ocrText: existing?.data.ocrText ?? '',
    dates: (existing?.data.dates.map((d) => ({ id: d.id, label: d.label, text: formatDate(d.date) })) ?? []) as DateDraft[],
    pending: [] as NewFile[],
    removed: [] as string[],
  }));
  const { title, cat, number, notes, vehicleId, ocrText, dates, pending, removed } = form.value;
  const setTitle = form.setter('title');
  const setCat = form.setter('cat');
  const setNumber = form.setter('number');
  const setNotes = form.setter('notes');
  const setVehicleId = form.setter('vehicleId');
  const setOcrText = form.setter('ocrText');
  const setDates = form.setter('dates');
  const setPending = form.setter('pending');
  const setRemoved = form.setter('removed');
  const [busy, setBusy] = useState('');

  const suggestions = (isVehicle ? VEHICLE_DATES : [...category(cat).dates]).filter((l) => !dates.some((d) => d.label === l));
  const addDate = (label: string) => setDates((all) => [...all, { id: randomUUID(), label, text: '' }]);
  const setDate = (id: string, patch: Partial<DateDraft>) => setDates((all) => all.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  async function attach(source: Source) {
    setBusy('files');
    try {
      const picked = await pickFiles(source);
      setPending((all) => [...all, ...picked.files]);
      if (!picked.text) return;
      setOcrText((t) => `${t}\n${picked.text}`.trim().slice(0, 4000));
      // Suggestions only fill blanks; they never overwrite what you typed.
      const guess = categorize(picked.text);
      if (guess.category && cat === 'other') setCat(guess.category);
      if (guess.number) setNumber((n) => n || guess.number!);
      if (guess.category) setTitle((t) => t || category(guess.category!).label);
    } catch (err) {
      showError(err);
    } finally {
      setBusy('');
    }
  }

  async function save() {
    if (!title.trim()) return Alert.alert(isVehicle ? 'Give the vehicle a name' : 'Give the document a title');
    const empty = dates.find((d) => !d.text.trim());
    if (empty) return Alert.alert('Date missing', `Choose a date for ${empty.label.trim() || 'the reminder'}, or remove it.`);
    const parsed = dates.map((d) => ({ id: d.id, label: d.label.trim() || 'Expires', date: parseDate(d.text) }));
    const bad = parsed.find((d) => !d.date);
    if (bad) return Alert.alert('Check the date', `${bad.label} needs a valid date.`);

    const data: ItemData = {
      title: title.trim(), category: cat, number: number.trim(), notes: notes.trim(), ocrText,
      vehicleId: isVehicle ? undefined : vehicleId, dates: parsed as ItemData['dates'],
    };
    setBusy('save');
    try {
      let id = savedId;
      if (id) await backend!.update(id, data);
      else {
        id = (await backend!.create(isVehicle ? 'vehicle' : 'document', data)).id;
        // Remembered so that retrying after a failed upload does not create a second copy.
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

  const kept = existing?.files.filter((f) => !removed.includes(f.id)) ?? [];
  const remove = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onPress}>
      <Icon name="close" />
    </Pressable>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: `${params.id ? 'Edit' : 'Add'} ${isVehicle ? 'vehicle' : 'document'}` }} />

      <Heading icon="paperclip" title="Scans and files" />
      <View style={s.wrap}>
        <Chip icon="camera" label="Camera" onPress={() => attach('camera')} />
        <Chip icon="image" label="Photos" onPress={() => attach('photos')} />
        <Chip icon="file-pdf-box" label="PDF or file" onPress={() => attach('files')} />
      </View>
      {busy === 'files' && <Text style={s.dim}>Reading the file…</Text>}
      {kept.map((f) => (
        <Row key={f.id} icon="paperclip" title={f.name} right={remove(`Remove ${f.name}`, () => setRemoved((all) => [...all, f.id]))} />
      ))}
      {pending.map((f, i) => (
        <Row key={i} icon="paperclip" title={f.name} subtitle="Not saved yet"
          right={remove(`Remove ${f.name}`, () => setPending((all) => all.filter((x) => x !== f)))} />
      ))}

      <Field icon={isVehicle ? 'car-side' : 'format-title'} label={isVehicle ? 'Vehicle name' : 'Title'} placeholder={isVehicle ? 'Honda City' : 'Dad’s passport'} value={title} onChangeText={setTitle} autoCorrect />
      {!isVehicle && (
        <View style={s.wrap}>
          {CATEGORIES.map((c) => <Chip key={c.id} icon={c.icon} color={c.color} label={c.label} on={cat === c.id} onPress={() => setCat(c.id)} />)}
        </View>
      )}
      <Field icon={isVehicle ? 'card-text' : 'pound'} label={isVehicle ? 'Registration number' : 'Document number'} value={number} onChangeText={setNumber} autoCapitalize="characters" />

      {!isVehicle && !!vehicles.length && (!existing || existing.canManage) && (
        <>
          <Text style={s.label}>Vehicle (anyone who can see the vehicle can see this)</Text>
          <View style={s.wrap}>
            <Chip label="None" on={!vehicleId} onPress={() => setVehicleId(undefined)} />
            {vehicles.map((v) => <Chip key={v.id} label={v.data.title} on={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />)}
          </View>
        </>
      )}

      <Heading icon="calendar-clock" title="Expiry and renewal dates" color="#E8590C" />
      {dates.map((d) => (
        <View key={d.id} style={s.card}>
          <Field icon="bell-outline" label="Reminder for" value={d.label} onChangeText={(label) => setDate(d.id, { label })} />
          <DateField label="Date" value={d.text} onChange={(text) => setDate(d.id, { text })} />
          <Button kind="danger" icon="delete-outline" title="Remove date" onPress={() => setDates((all) => all.filter((x) => x.id !== d.id))} />
        </View>
      ))}
      <View style={s.wrap}>
        {suggestions.map((label) => <Chip key={label} label={`+ ${label}`} onPress={() => addDate(label)} />)}
        <Chip label="+ Other date" onPress={() => addDate('')} />
      </View>

      <Field icon="note-text-outline" label="Notes" value={notes} onChangeText={setNotes} multiline autoCorrect />
      <Button icon="content-save" title="Save" busy={busy === 'save'} disabled={busy === 'files'} onPress={save} />
    </Screen>
  );
}
