import { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SECURITY_QUESTIONS } from '../lib/recovery';
import * as vault from '../security/vault';
import { useApp } from '../ui/AppContext';
import { Art, Button, Field, Screen, s, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';

/** Forgotten PIN: answer the three chosen questions, then choose a new PIN. Nothing is erased. */
export function Recover({ questions, onCancel, onErase }: { questions: string[]; onCancel: () => void; onErase: () => void }) {
  const app = useApp();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [dataKey, setDataKey] = useState<Uint8Array | null>(null);
  const [first, setFirst] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      const key = await vault.unlockWithAnswers(questions.map((id) => ({ id, answer: answers[id] ?? '' })));
      if (key) {
        setMessage('');
        return setDataKey(key);
      }
      const wait = await vault.lockoutSeconds();
      setMessage(wait ? `Too many wrong tries. Wait ${wait}s.` : 'Those answers do not match.');
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.flex}>
      <Screen>
        {dataKey ? (
          <PinPad
            key={first ? 'repeat' : 'new'}
            title={first ? 'Repeat new PIN' : 'Choose a new PIN'} message={message}
            onComplete={async (pin) => {
              if (!first) {
                setMessage('');
                return setFirst(pin);
              }
              if (pin !== first) {
                setMessage('The PINs did not match.');
                return setFirst('');
              }
              await app.resetPin(dataKey, pin).catch(showError);
            }}
          />
        ) : (
          <>
            <Art compact icon="lock-reset" chips={[{ icon: 'help-circle', label: '3 questions' }, { icon: 'folder-lock', label: 'Files stay safe' }]} />
            <Text style={s.title}>Reset your PIN</Text>
            {SECURITY_QUESTIONS.filter((q) => questions.includes(q.id)).map((q) => (
              <Field key={q.id} label={q.text} icon={q.icon} autoCapitalize="none" value={answers[q.id] ?? ''}
                onChangeText={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
            ))}
            {!!message && <Text style={s.error}>{message}</Text>}
            <Button icon="check" title="Check answers" busy={busy} disabled={questions.some((id) => !answers[id]?.trim())} onPress={check} />
          </>
        )}
        <Button kind="secondary" icon="arrow-left" title="Back" onPress={onCancel} />
        {!dataKey && <Button kind="danger" icon="delete-outline" title="Erase app instead" onPress={onErase} />}
      </Screen>
    </SafeAreaView>
  );
}
