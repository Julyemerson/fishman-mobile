import { ActivityIndicator, StyleSheet, Switch, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, IconName } from './Icon';
import { Tap } from './Tap';

import { colors, radius, spacing, touch } from '@/theme';
import type { FeedSlotMode } from '@/types/feeder';
import { formatMinutes } from '@/utils/feedTime';

const MODE: Record<FeedSlotMode, { label: string; icon: IconName; color: string }> = {
  ON: { label: 'Vai sair', icon: 'check-circle-outline', color: colors.primary },
  SKIP: { label: 'Pulada hoje', icon: 'skip-next-circle-outline', color: colors.textMuted },
  MANUAL: {
    label: 'Manual · tratar à mão',
    icon: 'hand-back-right-outline',
    color: colors.onWarning,
  },
};

interface FeedSlotRowProps {
  minuteOfDay: number;
  mode: FeedSlotMode;
  /** O horário já chegou: só mostra, sem toggle. */
  past?: boolean;
  busy?: boolean;
  onToggle: () => void;
}

/**
 * Um horário de dose com seu toggle. A linha inteira é o alvo de toque
 * (o Switch sozinho é pequeno demais para o público do app).
 */
export function FeedSlotRow({ minuteOfDay, mode, past, busy, onToggle }: FeedSlotRowProps) {
  const isOn = mode === 'ON';
  const m = MODE[mode];
  const time = formatMinutes(minuteOfDay);
  const disabled = past || busy;

  return (
    <Tap
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn, disabled: !!past, busy }}
      accessibilityLabel={`Dose das ${time}, ${past ? 'já passou' : m.label}`}
      accessibilityHint={past ? undefined : isOn ? 'Toque para desligar' : 'Toque para ligar'}
      style={({ pressed }) => [
        styles.row,
        !isOn && styles.rowOff,
        mode === 'MANUAL' && styles.rowManual,
        past && styles.past,
        pressed && styles.pressed,
      ]}>
      <AppText variant="title" style={styles.time}>
        {time}
      </AppText>
      <View style={styles.status}>
        <Icon name={past ? 'clock-check-outline' : m.icon} size={20} color={m.color} />
        <AppText variant="label" color={past ? colors.textMuted : m.color} style={styles.flex}>
          {past ? (isOn ? 'Já passou' : `Já passou · ${m.label.toLowerCase()}`) : m.label}
        </AppText>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.primary} style={styles.switch} />
      ) : past ? null : (
        <Switch
          value={isOn}
          onValueChange={onToggle}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor={colors.surface}
          ios_backgroundColor={colors.borderStrong}
          style={styles.switch}
          // A linha já anuncia o estado; o Switch não precisa ser lido de novo.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touch.min + 8,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowOff: {
    backgroundColor: colors.off,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  rowManual: {
    backgroundColor: colors.warning,
    borderColor: colors.warningBorder,
  },
  past: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.75,
  },
  time: {
    fontFamily: 'Nunito_900Black',
    fontVariant: ['tabular-nums'],
    minWidth: 68,
  },
  status: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flex: {
    flex: 1,
  },
  switch: {
    transform: [{ scale: 1.15 }],
  },
});
