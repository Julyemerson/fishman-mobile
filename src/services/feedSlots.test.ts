import { http, HttpResponse } from 'msw';

import { disableFeedSlot, disabledMinutes, enableFeedSlot, getFeedSlots } from './feedSlots';

import { API, server } from '@/test/server';

it('busca os horários de hoje', async () => {
  const slots = [
    { minuteOfDay: 480, mode: 'ON', past: true },
    { minuteOfDay: 540, mode: 'SKIP', past: false },
  ];
  server.use(http.get(`${API}/feeders/f1/slots`, () => HttpResponse.json(slots)));

  await expect(getFeedSlots('f1')).resolves.toEqual(slots);
});

it('desliga um horário mandando o modo escolhido', async () => {
  let body: unknown;
  server.use(
    http.put(`${API}/feeders/f1/slots/600`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({});
    })
  );

  await disableFeedSlot('f1', 600, 'MANUAL');

  expect(body).toEqual({ mode: 'MANUAL' });
});

it('religa um horário', async () => {
  let called = false;
  server.use(
    http.delete(`${API}/feeders/f1/slots/600`, () => {
      called = true;
      return HttpResponse.json({ mode: 'ON' });
    })
  );

  await enableFeedSlot('f1', 600);

  expect(called).toBe(true);
});

it('propaga o erro do servidor (ex.: horário já passou)', async () => {
  server.use(
    http.put(`${API}/feeders/f1/slots/600`, () =>
      HttpResponse.json({ message: 'Esse horário já passou hoje.' }, { status: 400 })
    )
  );

  await expect(disableFeedSlot('f1', 600, 'SKIP')).rejects.toThrow();
});

it('disabledMinutes devolve só os horários desligados', () => {
  expect(
    disabledMinutes([
      { minuteOfDay: 480, mode: 'ON', past: true },
      { minuteOfDay: 540, mode: 'SKIP', past: false },
      { minuteOfDay: 600, mode: 'MANUAL', past: false },
    ])
  ).toEqual([540, 600]);
  expect(disabledMinutes(undefined)).toEqual([]);
});
