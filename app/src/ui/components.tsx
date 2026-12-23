import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, type TextInputProps,
} from 'react-native';

export const colors = {
  bg: '#F5F6FA', card: '#FFFFFF', text: '#14161F', dim: '#667085', line: '#E4E7EC',
  primary: '#3447D4', soft: '#E9ECFD', danger: '#C0362C', warn: '#B25E09', ok: '#1E7F4F',
};

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = ({ name, size = 22, color = colors.primary }: { name: string; size?: number; color?: string }) => (
  <MaterialCommunityIcons name={name as IconName} size={size} color={color} />
);

export function Screen({ children }: { children: ReactNode }) {
  return (
    // iOS insets the scroll view itself; Android needs the wrapper to shrink it.
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'android' ? 'padding' : undefined}>
      <ScrollView
        style={s.flex} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Button({ title, onPress, kind = 'primary', busy, disabled, icon }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; busy?: boolean; disabled?: boolean; icon?: string;
}) {
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? colors.danger : colors.primary;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={title} disabled={busy || disabled} onPress={onPress}
      style={({ pressed }) => [
        s.button, kind === 'primary' ? s.primary : s.secondary, (pressed || disabled) && { opacity: 0.6 },
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={20} color={fg} />}
          <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={s.gap4}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label} placeholderTextColor="#98A2B3" autoCorrect={false}
        style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, style]} {...props} />
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={{ color: on ? '#fff' : colors.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ icon, title, subtitle, onPress, right, tone }: {
  icon: string; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; tone?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined} onPress={onPress}
      style={({ pressed }) => [s.row, pressed && onPress && { opacity: 0.6 }]}>
      <View style={s.badge}><Icon name={icon} /></View>
      <View style={s.flex}>
        <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={[s.dim, tone ? { color: tone } : null]} numberOfLines={2}>{subtitle}</Text>}
      </View>
      {right ?? (onPress && <Icon name="chevron-right" color={colors.dim} />)}
    </Pressable>
  );
}

export const Empty = ({ icon, text }: { icon: string; text: string }) => (
  <View style={s.empty}>
    <Icon name={icon} size={48} color="#98A2B3" />
    <Text style={[s.dim, { textAlign: 'center' }]}>{text}</Text>
  </View>
);

export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));
export const showError = (err: unknown) => Alert.alert('Something went wrong', errorText(err));

export function confirm(title: string, message: string, action: string, onYes: () => void) {
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: onYes }]);
}

export const expiryTone = (days: number) => (days < 0 ? colors.danger : days <= 30 ? colors.warn : colors.dim);

export const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { padding: 16, gap: 12, paddingBottom: 48 },
  gap4: { gap: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  heading: { fontSize: 17, fontWeight: '600', color: colors.text, marginTop: 8 },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  dim: { fontSize: 13, color: colors.dim, lineHeight: 18 },
  label: { fontSize: 13, color: colors.dim, fontWeight: '600' },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12,
    fontSize: 16, color: colors.text,
  },
  button: {
    minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
    paddingHorizontal: 16,
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  buttonText: { fontSize: 16, fontWeight: '600' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  badge: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 10 },
  empty: { alignItems: 'center', gap: 12, padding: 32 },
});
