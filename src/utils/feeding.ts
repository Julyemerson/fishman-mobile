import type { IFeedingLog } from '@/types/feeder';
import { isoToMinutes } from '@/utils/feedTime';

/**
 * kg que saíram hoje: doses enviadas ao equipamento ou confirmadas por ele, e
 * doses manuais (o produtor tratou à mão). UNCONFIRMED fica de fora: o
 * equipamento nunca respondeu, então não dá para afirmar que a ração saiu.
 */
export function sumDeliveredKg(logs: IFeedingLog[]): number {
  return logs
    .filter(
      (log) => log.status === 'CONFIRMED' || log.status === 'SUCCESS' || log.status === 'MANUAL'
    )
    .reduce((total, log) => total + log.doseKg, 0);
}

export interface FeederToday {
  /** kg que saíram hoje (null = não foi possível carregar as doses). */
  deliveredKg: number | null;
  /** Meta diária em kg (null = não configurada). */
  goalKg: number | null;
  /** 0 a 1, ou null quando não dá para calcular. */
  progress: number | null;
}

export function getFeederToday(
  feeder: { initialDistributedWeight: number | null },
  logs: IFeedingLog[] | undefined
): FeederToday {
  const deliveredKg = logs ? sumDeliveredKg(logs) : null;
  const goalKg = feeder.initialDistributedWeight || null;
  const progress = deliveredKg !== null && goalKg ? Math.min(1, deliveredKg / goalKg) : null;
  return { deliveredKg, goalKg, progress };
}

/** O backend não alimenta sem a vazão calibrada (kg/s). */
export function needsCalibration(feeder: { kilogramsPerSecond: number | null }): boolean {
  return !feeder.kilogramsPerSecond || feeder.kilogramsPerSecond <= 0;
}

/** Algo que o produtor precisa resolver: sem sinal, ou ligado mas sem calibração. */
export function needsAttention(feeder: {
  isActive: boolean;
  isOnline: boolean;
  kilogramsPerSecond: number | null;
}): boolean {
  return !feeder.isOnline || (feeder.isActive && needsCalibration(feeder));
}

export interface NextFeed {
  /** Minutos desde a meia-noite. */
  minutes: number;
  /** A próxima ração só amanhã (janela de hoje já acabou). */
  tomorrow: boolean;
}

interface ScheduleFeeder {
  isActive: boolean;
  startFeedTime: string | null;
  stopFeedTime: string | null;
  feedInterval: number | null;
}

function minutesOfDayLocal(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function scheduleOf(feeder: ScheduleFeeder) {
  const start = isoToMinutes(feeder.startFeedTime);
  const stop = isoToMinutes(feeder.stopFeedTime);
  const interval = feeder.feedInterval;
  if (start === null || stop === null || !interval || stop <= start) return null;
  return { start, stop, interval };
}

/** Horário da dose (slot) a que um minuto pertence — mesma conta do backend. */
function slotOf(minutes: number, start: number, interval: number): number {
  return start + Math.max(0, Math.floor((minutes - start) / interval)) * interval;
}

/**
 * Primeiro minuto, a partir de `candidate`, que não cai num horário desligado.
 * null = todos os horários restantes de hoje estão desligados.
 */
function skipDisabled(
  candidate: number,
  { start, stop, interval }: { start: number; stop: number; interval: number },
  disabled: readonly number[]
): number | null {
  let minutes = candidate;
  while (minutes < stop) {
    const slot = slotOf(minutes, start, interval);
    if (!disabled.includes(slot)) return minutes;
    minutes = slot + interval;
  }
  return null;
}

/**
 * Quando sai a próxima ração, seguindo a regra do cron do backend (isDoseDue):
 * dentro da janela, a dose sai `interval` minutos depois da última; se a última
 * falhou ou ficou pendente (ou ainda não houve dose hoje), sai no próximo minuto.
 * UNCONFIRMED conta como dose dada: o backend não a repete e segue o intervalo.
 * Horários desligados hoje (`disabled`, em minutos) são pulados.
 * Usa o relógio do aparelho, que está no mesmo fuso da fazenda.
 */
export function getNextFeed(
  feeder: ScheduleFeeder,
  logsToday: IFeedingLog[] | undefined,
  now = new Date(),
  disabled: readonly number[] = []
): NextFeed | null {
  const schedule = scheduleOf(feeder);
  if (!feeder.isActive || !schedule) return null;
  const { start, stop, interval } = schedule;
  const nowMin = minutesOfDayLocal(now);

  // Amanhã todos os horários voltam a ficar ligados.
  const tomorrow: NextFeed = { minutes: start, tomorrow: true };
  const at = (candidate: number): NextFeed => {
    const minutes = skipDisabled(candidate, schedule, disabled);
    return minutes === null ? tomorrow : { minutes, tomorrow: false };
  };

  if (nowMin < start) return at(start);
  if (nowMin >= stop) return tomorrow;

  const last = logsToday?.[0]; // a API devolve as mais recentes primeiro
  if (!last || last.status === 'FAILED' || last.status === 'PENDING') {
    return at(Math.min(nowMin + 1, stop - 1));
  }

  const next = minutesOfDayLocal(new Date(last.triggeredAt)) + interval;
  if (next >= stop) return tomorrow;
  return at(Math.max(next, nowMin));
}

/**
 * Quantas doses ainda faltam hoje (0 fora da janela ou desligado). Doses puladas
 * ou manuais já registradas contam como feitas; horários desligados que ainda
 * não chegaram (`disabled`) não contam como "faltam".
 */
export function getRemainingDoses(
  feeder: ScheduleFeeder,
  logsToday: IFeedingLog[] | undefined,
  now = new Date(),
  disabled: readonly number[] = []
): number {
  const schedule = scheduleOf(feeder);
  if (!feeder.isActive || !schedule) return 0;
  const nowMin = minutesOfDayLocal(now);
  if (nowMin >= schedule.stop) return 0;
  const planned = Math.floor((schedule.stop - schedule.start) / schedule.interval);
  const done = (logsToday ?? []).filter(
    (l) => l.status !== 'FAILED' && l.status !== 'CANCELLED'
  ).length;
  const disabledAhead = disabled.filter((m) => m > nowMin).length;
  return Math.max(0, planned - done - disabledAhead);
}
