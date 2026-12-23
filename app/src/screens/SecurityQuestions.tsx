import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { REQUIRED_QUESTIONS, SECURITY_QUESTIONS, normalizeAnswer, type Answer } from '../lib/recovery';
import { Art, Button, colors, Field, Icon, Screen, s, showError } from '../ui/components';

export function SecurityQuestions({ onDone, saveLabel = 'Continue' }: {
  onDone: (answers: Answer[]) => void | Promise<void>; saveLabel?: string;
}) {
  // Insertion order is the order the questions were picked.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const ids = Object.keys(picked);
  const ready = ids.length === REQUIRED_QUESTIONS && ids.every((id) => normalizeAnswer(picked[id]).length >= 2);

  const toggle = (id: string) =>
    setPicked((all) => {
      if (id in all) return Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
      return Object.keys(all).length < REQUIRED_QUESTIONS ? { ...all, [id]: '' } : all;
    });

  async function save() {
    setBusy(true);
    // Let the spinner paint before the key derivation occupies the JS thread.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await onDone(ids.map((id) => ({ id, answer: picked[id] })));
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Art compact icon="lock-question" chips={[{ icon: 'key-variant', label: 'PIN reset' }, { icon: 'shield-check', label: 'Stays on phone' }]} />
      <Text style={s.title}>Pick 3 security questions</Text>
      <Text style={s.dim}>
        They let you set a new PIN if you forget it. Anyone who knows all three answers can do the same, so choose ones your
        family could not guess.
      </Text>
      <Text style={[s.label, { color: colors.primary }]}>{ids.length} of {REQUIRED_QUESTIONS} chosen</Text>
      {SECURITY_QUESTIONS.map((q) => {
        const on = q.id in picked;
        const off = !on && ids.length === REQUIRED_QUESTIONS;
        return (
          <View key={q.id} style={[s.card, on && q2.on, off && { opacity: 0.45 }]}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: off }} onPress={() => toggle(q.id)} style={q2.line}>
              <View style={s.badge}><Icon name={q.icon} /></View>
              <Text style={[s.rowTitle, s.flex]}>{q.text}</Text>
              <Icon name={on ? 'check-circle' : 'circle-outline'} color={on ? colors.primary : colors.dim} />
            </Pressable>
            {on && (
              <Field label="Your answer" icon="pencil-outline" value={picked[q.id]} autoCapitalize="none"
                onChangeText={(answer) => setPicked((all) => ({ ...all, [q.id]: answer }))} />
            )}
          </View>
        );
      })}
      <Button icon="check" title={saveLabel} busy={busy} disabled={!ready} onPress={save} />
    </Screen>
  );
}

const q2 = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  on: { borderWidth: 2, borderColor: colors.primary },
});
