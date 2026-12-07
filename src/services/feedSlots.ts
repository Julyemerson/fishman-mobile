import api from '@/services/api';
import type { FeedSlotMode, IFeedSlot } from '@/types/feeder';

/** Horários das doses de hoje, com o que está ligado ou desligado. */
export async function getFeedSlots(feederId: string): Promise<IFeedSlot[]> {
  const { data } = await api.get<IFeedSlot[]>(`/feeders/${feederId}/slots`);
  return data;
}

/** Desliga (só hoje) a dose de um horário: pula ou o produtor trata à mão. */
export async function disableFeedSlot(
  feederId: string,
  minuteOfDay: number,
  mode: Exclude<FeedSlotMode, 'ON'>
): Promise<void> {
  await api.put(`/feeders/${feederId}/slots/${minuteOfDay}`, { mode });
}

/** Religa a dose de um horário de hoje. */
export async function enableFeedSlot(feederId: string, minuteOfDay: number): Promise<void> {
  await api.delete(`/feeders/${feederId}/slots/${minuteOfDay}`);
}

/** Minutos dos horários desligados (para "Próxima ração" e "Faltam hoje"). */
export function disabledMinutes(slots: IFeedSlot[] | undefined): number[] {
  return (slots ?? []).filter((s) => s.mode !== 'ON').map((s) => s.minuteOfDay);
}
