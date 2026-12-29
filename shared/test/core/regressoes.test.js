import { beforeEach, expect, test } from 'vitest';
import { createMemoryStore } from '../../src/core/memoryStore.js';
import { createActivity, getActivity, listActivities, setStatus, setStep, updateActivity } from '../../src/core/activities.js';
import { cancelRoutine, createRoutine, updateRoutine } from '../../src/core/routines.js';

const now = { date: '2026-11-02', minutes: 480 }; // segunda-feira
const U = 'u1';
let store;
beforeEach(() => { store = createMemoryStore(); });

const rotina = (extra = {}) => createRoutine(store, U, {
  name: 'Treino', startMinutes: 390, endMinutes: 420, frequency: 'DAILY', startDate: '2026-11-02', ...extra,
}, now);
const datas = async (to = '2026-11-20') => (await listActivities(store, U, { from: '2026-11-02', to, nowDate: now.date })).map((a) => a.date);

test('editar uma repetição com data para parar não faz ela voltar', async () => {
  const r = await rotina();
  await cancelRoutine(store, U, r.id, { fromDate: '2026-11-06' }, now);
  await updateRoutine(store, U, r.id, { name: 'Corrida', fromDate: '2026-11-04' }, now);
  expect(await datas()).toEqual(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05']);
});

test('mudar só o nome mantém o ritmo de "a cada 3 dias" e de "a cada 2 semanas"', async () => {
  const dias = await rotina({ frequency: 'CUSTOM', intervalValue: 3, intervalUnit: 'DAY' });
  await updateRoutine(store, U, dias.id, { name: 'Corrida', fromDate: '2026-11-03' }, now);
  expect(await datas('2026-11-12')).toEqual(['2026-11-02', '2026-11-05', '2026-11-08', '2026-11-11']);

  store = createMemoryStore();
  const semanas = await rotina({ frequency: 'CUSTOM', intervalValue: 2, intervalUnit: 'WEEK', weekdays: [2], startDate: '2026-11-03' });
  await updateRoutine(store, U, semanas.id, { name: 'Corrida', fromDate: '2026-11-10' }, now);
  expect(await datas('2026-12-02')).toEqual(['2026-11-03', '2026-11-17', '2026-12-01']);
});

test('data absurda para parar ou editar é recusada', async () => {
  const r = await rotina();
  await expect(cancelRoutine(store, U, r.id, { fromDate: '9999-12-31' }, now)).rejects.toMatchObject({ status: 400 });
  await expect(updateRoutine(store, U, r.id, { name: 'X', fromDate: '9999-12-31' }, now)).rejects.toMatchObject({ status: 400 });
});

test('editar a atividade mantém marcadas as etapas que continuam', async () => {
  const a = await createActivity(store, U, { name: 'Estudar', date: now.date, startMinutes: 600, endMinutes: 660, steps: ['Ler', 'Resumir'], now }, now);
  await setStep(store, U, a.id, a.steps[0].id, { done: true });
  const depois = await updateActivity(store, U, a.id, { name: 'Estudar mais', steps: ['Ler', 'Exercícios'] }, now);
  expect(depois.steps.map((s) => [s.text, s.done])).toEqual([['Ler', true], ['Exercícios', false]]);
});

test('"Concluir" mantém o tempo real já registrado; voltar a pendente apaga', async () => {
  const a = await createActivity(store, U, { name: 'Estudar', date: now.date, startMinutes: 600, endMinutes: 660 }, now);
  await setStatus(store, U, a.id, { status: 'PARTIAL', actualStart: 600, actualEnd: 620 });
  await setStatus(store, U, a.id, { status: 'DONE' });
  expect(await getActivity(store, U, a.id)).toMatchObject({ actualStart: 600, actualEnd: 620 });
  await setStatus(store, U, a.id, { status: 'PENDING' });
  expect(await getActivity(store, U, a.id)).toMatchObject({ actualStart: null, actualEnd: null });
});

test('levar uma atividade para um dia ainda não aberto avisa se uma repetição ocupa o horário', async () => {
  await rotina();
  const a = await createActivity(store, U, { name: 'Médico', date: now.date, startMinutes: 600, endMinutes: 660 }, now);
  await expect(updateActivity(store, U, a.id, { date: '2026-11-25', startMinutes: 400, endMinutes: 410 }, now)).rejects.toMatchObject({ code: 'OVERLAP' });
});
