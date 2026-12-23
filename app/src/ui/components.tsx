import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, type TextInputProps,
} from 'react-native';

export const colors = {
  bg: '#F3F8FC', card: '#FFFFFF', text: '#0F2033', dim: '#5B6B7F', line: '#E1EAF2',
  primary: '#0A6CCB', soft: '#E3F0FB', navy: '#163A5F', sky: '#DDE9F3', danger: '#C0362C', warn: '#B25E09', ok: '#1E7F4F',
};

export const gradients = {
  brand: ['#0A6CCB', '#15AABF'],
  vehicles: ['#0B7285', '#12B8A6'],
  money: ['#087F5B', '#40C057'],
  alerts: ['#E8590C', '#F59F00'],
} as const;
export type Gradient = keyof typeof gradients;

const shadow = { boxShadow: '0 4px 14px rgba(22, 58, 95, 0.08)' } as const;

/** A coloured banner with a few headline numbers. */
export function Hero({ tone = 'brand', icon, title, value, stats }: {
  tone?: Gradient; icon: string; title: string; value?: string; stats?: { label: string; value: string | number }[];
}) {
  return (
    <LinearGradient colors={gradients[tone]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
      <View style={s.heroGhost}><Icon name={icon} size={96} color="rgba(255,255,255,0.16)" /></View>
      <Text style={s.heroTitle}>{title}</Text>
      {!!value && <Text style={s.heroValue} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>}
      {!!stats && (
        <View style={s.heroStats}>
          {stats.map((stat) => (
            <View key={stat.label} style={s.heroStat}>
              <Text style={s.heroStatValue} adjustsFontSizeToFit numberOfLines={1}>{stat.value}</Text>
              <Text style={s.heroStatLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      )}
    </LinearGradient>
  );
}

export function GradientIcon({ name, tone = 'brand', size = 120 }: { name: string; tone?: Gradient; size?: number }) {
  return (
    <LinearGradient colors={gradients[tone]} style={{ width: size, height: size, borderRadius: size / 3, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size / 2} color="#fff" />
    </LinearGradient>
  );
}

/** A centre icon in soft rings with floating labels. Fills the space it is given unless compact. */
export function Art({ icon, chips = [], color = colors.navy, compact }: {
  icon: string; chips?: { icon: string; label: string }[]; color?: string; compact?: boolean;
}) {
  const size = compact ? 72 : 140;
  const places = compact
    ? [{ left: 12, top: 14 }, { right: 12, bottom: 14 }]
    : [{ left: 16, top: 18 }, { right: 12, top: '42%' }, { left: 28, bottom: 18 }] as const;
  const ring = (d: number, opacity: number) => (
    <View style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: '#fff', opacity }} />
  );
  return (
    <View style={[s.art, compact ? { height: 170 } : { flex: 1, minHeight: 260 }]}>
      {ring(compact ? 150 : 290, 0.45)}
      {ring(compact ? 108 : 205, 0.6)}
      <View style={{ width: size, height: size, borderRadius: size / 3.2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', ...shadow }}>
        <Icon name={icon} size={size * 0.55} color="#fff" />
      </View>
      {chips.slice(0, places.length).map((chip, i) => (
        <View key={chip.label} style={[s.floating, places[i]]}>
          <Icon name={chip.icon} size={compact ? 15 : 18} color={colors.navy} />
          <Text style={[s.floatingText, compact && { fontSize: 12 }]}>{chip.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function Heading({ icon, title, color = colors.primary }: { icon: string; title: string; color?: string }) {
  return (
    <View style={s.headingRow}>
      <View style={[s.headingBadge, { backgroundColor: `${color}1F` }]}><Icon name={icon} size={18} color={color} /></View>
      <Text style={[s.heading, { marginTop: 0 }]}>{title}</Text>
    </View>
  );
}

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
        pressed && { transform: [{ scale: 0.98 }] },
      ]}>
      {kind === 'primary' && (
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.fill} />
      )}
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={20} color={fg} />}
          <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, style, icon, ...props }: TextInputProps & { label: string; icon?: string }) {
  return (
    <View style={s.gap4}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputBox}>
        {icon && <View style={s.inputIcon}><Icon name={icon} size={20} /></View>}
        <TextInput
          accessibilityLabel={label} placeholderTextColor="#98A2B3" autoCorrect={false}
          style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, style]} {...props} />
      </View>
    </View>
  );
}

export function Chip({ label, on, onPress, color = colors.primary, icon }: { label: string; on?: boolean; onPress: () => void; color?: string; icon?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && { backgroundColor: color, borderColor: color }]}>
      {icon && <Icon name={icon} size={16} color={on ? '#fff' : color} />}
      <Text style={{ color: on ? '#fff' : colors.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ icon, title, subtitle, onPress, right, tone, color = colors.primary }: {
  color?: string; icon: string; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; tone?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined} onPress={onPress}
      style={({ pressed }) => [s.row, pressed && onPress && { opacity: 0.6 }]}>
      <View style={[s.badge, { backgroundColor: `${color}1F` }]}><Icon name={icon} color={color} /></View>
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
    <View style={s.emptyRing}>
      <View style={s.emptyCore}><Icon name={icon} size={40} color="#fff" /></View>
    </View>
    <Text style={[s.dim, { textAlign: 'center', fontSize: 14 }]}>{text}</Text>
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
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12 },
  inputIcon: { paddingLeft: 12 },
  input: { flex: 1, padding: 12, fontSize: 16, color: colors.text },
  art: { alignSelf: 'stretch', backgroundColor: colors.sky, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  floating: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 14, paddingVertical: 10, ...shadow },
  floatingText: { color: colors.navy, fontSize: 14, fontWeight: '700' },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  headingBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  emptyRing: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.sky, alignItems: 'center', justifyContent: 'center' },
  emptyCore: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  button: {
    minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
    paddingHorizontal: 16, overflow: 'hidden',
  },
  primary: { backgroundColor: colors.primary },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  hero: { borderRadius: 22, padding: 18, gap: 6, overflow: 'hidden' },
  heroGhost: { position: 'absolute', right: -10, top: -20 },
  heroTitle: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800' },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 8 },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: 10 },
  heroStatValue: { color: '#fff', fontSize: 19, fontWeight: '700' },
  heroStatLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  buttonText: { fontSize: 16, fontWeight: '600' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 12, ...shadow },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  badge: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 10, ...shadow },
  empty: { alignItems: 'center', gap: 12, padding: 32 },
});
