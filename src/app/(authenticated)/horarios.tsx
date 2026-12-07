import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  Banner,
  EmptyState,
  FeedSlotRow,
  Icon,
  Screen,
  Skeleton,
} from '@/components/ui';
import { useAutoRefresh } from '@/hooks/useAutoRefresh';
import { errorMessage } from '@/services/apiError';
import { disableFeedSlot, enableFeedSlot, getFeedSlots } from '@/services/feedSlots';
import { useFeederStore } from '@/store/feeder.store';
import { colors, radius, spacing } from '@/theme';
import type { FeedSlotMode, IFeedSlot } from '@/types/feeder';
import { formatMinutes } from '@/utils/feedTime';
import { haptics } from '@/utils/haptics';

/**
 * Horários das doses de hoje, cada um com um toggle. Desligar pergunta se a
 * dose é pulada ou se o produtor vai tratar à mão. Vale só para hoje.
 */
export default function Horarios() {
  const router = useRouter();
  const { feederId } = useLocalSearchParams<{ feederId: string }>();
  const feeder = useFeederStore((s) => s.feeders.find((f) => f.id === feederId));

  const [slots, setSlots] = useState<IFeedSlot[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyMinute, setBusyMinute] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!feederId) return;
    try {
      setSlots(await getFeedSlots(feederId));
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error));
    }
  }, [feederId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  // Os horários vão "passando" com a tela aberta.
  useAutoRefresh(load);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function setMode(minute: number, mode: FeedSlotMode) {
    setSlots((current) =>
      current ? current.map((s) => (s.minuteOfDay === minute ? { ...s, mode } : s)) : current
    );
  }

  async function apply(slot: IFeedSlot, next: FeedSlotMode) {
    if (next === 'ON') haptics.turnOn();
    else haptics.turnOff();

    setBusyMinute(slot.minuteOfDay);
    setMode(slot.minuteOfDay, next); // aparece na hora; desfaz se falhar
    try {
      if (next === 'ON') await enableFeedSlot(feederId!, slot.minuteOfDay);
      else await disableFeedSlot(feederId!, slot.minuteOfDay, next);
    } catch (error) {
      setMode(slot.minuteOfDay, slot.mode);
      haptics.error();
      Alert.alert('Não foi possível mudar', errorMessage(error));
      load(); // ex.: o horário acabou de passar
    } finally {
      setBusyMinute(null);
    }
  }

  function handleToggle(slot: IFeedSlot) {
    if (slot.past || busyMinute !== null) return;

    if (slot.mode !== 'ON') {
      apply(slot, 'ON');
      return;
    }

    haptics.tap();
    Alert.alert(
      `Desligar a dose das ${formatMinutes(slot.minuteOfDay)}?`,
      'Só hoje. O que vai acontecer com a ração desse horário?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Pular a dose', style: 'destructive', onPress: () => apply(slot, 'SKIP') },
        { text: 'Vou tratar à mão', onPress: () => apply(slot, 'MANUAL') },
      ]
    );
  }

  const back = { label: 'Voltar', onPress: () => router.back() };
  const header = <AppHeader title="Horários de hoje" back={back} />;

  if (!feeder) {
    return (
      <Screen header={header} scroll={false}>
        <EmptyState
          icon="help-circle-outline"
          title="Alimentador não encontrado"
          message="Volte e abra o alimentador de novo."
          action={{ label: 'Voltar', icon: 'arrow-left', onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  const goToConfig = () =>
    router.replace({ pathname: '/configurar', params: { feederId: feeder.id } });
  const offCount = slots?.filter((s) => s.mode !== 'ON').length ?? 0;

  return (
    <Screen header={header} refreshing={refreshing} onRefresh={refresh}>
      <AppText variant="cardTitle">{feeder.name}</AppText>

      {!feeder.isActive && (
        <Banner
          variant="info"
          icon="power"
          title="Alimentador desligado"
          message="Nenhuma dose sai enquanto ele estiver desligado, mesmo os horários ligados aqui."
        />
      )}

      {loadError && (
        <Banner
          variant="error"
          title="Não foi possível ver os horários"
          message={loadError}
          action={{ label: 'Tentar de novo', icon: 'refresh', onPress: load }}
        />
      )}

      {slots === null ? (
        !loadError && (
          <View style={styles.list}>
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        )
      ) : slots.length === 0 ? (
        <EmptyState
          icon="clock-outline"
          title="Sem horários"
          message="Diga o horário de começar, de parar e de quanto em quanto tempo."
          action={{ label: 'Configurar agora', icon: 'tune-variant', onPress: goToConfig }}
        />
      ) : (
        <>
          <View style={styles.note} accessible>
            <Icon name="information-outline" size={22} color={colors.primary} />
            <AppText variant="label" color={colors.primary} style={styles.flex}>
              Vale só para hoje. Amanhã todas as doses voltam a sair.
              {offCount > 0 && ` ${offCount} ${offCount === 1 ? 'desligada' : 'desligadas'}.`}
            </AppText>
          </View>
          <View style={styles.list}>
            {slots.map((slot) => (
              <FeedSlotRow
                key={slot.minuteOfDay}
                minuteOfDay={slot.minuteOfDay}
                mode={slot.mode}
                past={slot.past}
                busy={busyMinute === slot.minuteOfDay}
                onToggle={() => handleToggle(slot)}
              />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  flex: {
    flex: 1,
  },
});
