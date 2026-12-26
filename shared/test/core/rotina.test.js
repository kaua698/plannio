import { beforeEach, describe, expect, test } from 'vitest';
import { createMemoryStore } from '../../src/core/memoryStore.js';
import { createActivity, setStatus, updateActivity } from '../../src/core/activities.js';
import { createCategory } from '../../src/core/categories.js';
import { createRoutine } from '../../src/core/routines.js';
import { getDayNote, saveDayNote } from '../../src/core/dayNotes.js';
import { answerReview, createSubject, deleteSubject, listStudies, recordStudy } from '../../src/core/studies.js';
import { createChain, deleteChain, listChains, logChain } from '../../src/core/chains.js';
import { getConsistency, getWeekReview } from '../../src/core/insights.js';

const HOJE = '2026-11-04';
const now = { date: HOJE, minutes: 600 };
const U = 'u1';
let store;
const erro = async (p) => { try { await p; } catch (e) { return e; } throw new Error('esperava erro'); };
const ativ = (name, date, start, end, extra = {}) => createActivity(store, U, { name, date, startMinutes: start, endMinutes: end, allowOverlap: true, ...extra }, now);

beforeEach(() => { store = createMemoryStore(); });

describe('anotações do dia (ritual da manhã e fechar o dia)', () => {
  test('dia sem anotação devolve tudo vazio', async () => {
    expect(await getDayNote(store, U, HOJE)).toEqual({ date: HOJE, priorities: [], intention: null, energy: null, reflection: null, weekReflection: null });
  });
  test('salva até 3 prioridades do próprio dia, a intenção, a energia e a reflexão, em partes', async () => {
    const a = await ativ('Lista', HOJE, 840, 900);
    const b = await ativ('Academia', HOJE, 1020, 1110);
    await saveDayNote(store, U, HOJE, { priorities: [a.id, b.id], intention: 'Terminar a lista.' });
    await saveDayNote(store, U, HOJE, { energy: 4, reflection: 'Estudar depois do almoço rendeu.' });
    expect(await getDayNote(store, U, HOJE)).toMatchObject({ priorities: [a.id, b.id], intention: 'Terminar a lista.', energy: 4, reflection: 'Estudar depois do almoço rendeu.' });
  });
  test('recusa mais de 3 prioridades, atividade de outro dia ou de outra pessoa, e energia fora de 1 a 5', async () => {
    const ids = [];
    for (let i = 0; i < 4; i += 1) ids.push((await ativ(`A${i}`, HOJE, 600 + i * 30, 620 + i * 30)).id);
    expect((await erro(saveDayNote(store, U, HOJE, { priorities: ids }))).fields.priorities).toBe('Escolha até 3 prioridades.');
    const amanha = await ativ('Amanhã', '2026-11-05', 600, 630);
    expect((await erro(saveDayNote(store, U, HOJE, { priorities: [amanha.id] }))).fields.priorities).toBeTruthy();
    const alheia = await createActivity(store, 'u2', { name: 'X', date: HOJE, startMinutes: 600, endMinutes: 630 }, now);
    expect((await erro(saveDayNote(store, U, HOJE, { priorities: [alheia.id] }))).fields.priorities).toBeTruthy();
    expect((await erro(saveDayNote(store, U, HOJE, { energy: 6 }))).fields.energy).toBeTruthy();
  });
});

describe('estudos com revisão espaçada', () => {
  test('registrar um assunto cria revisões em 1, 3, 7 e 14 dias', async () => {
    const m = await createSubject(store, U, { name: 'Física' });
    await recordStudy(store, U, { subjectId: m.id, name: 'Leis de Newton', studiedOn: HOJE });
    const { subjects, upcoming } = await listStudies(store, U, { today: HOJE });
    expect(subjects).toEqual([{ id: m.id, name: 'Física', topics: 1 }]);
    expect(upcoming.map((d) => [d.date, d.count]).filter(([, c]) => c)).toEqual([['2026-11-05', 1], ['2026-11-07', 1], ['2026-11-11', 1]]);
    const dias = (await store.transaction((tx) => tx.reviews.findMany({ userId: U }))).map((r) => [r.step, r.dueDate]).sort();
    expect(dias).toEqual([[1, '2026-11-05'], [2, '2026-11-07'], [3, '2026-11-11'], [4, '2026-11-18']]);
  });
  test('revisões vencidas aparecem; acertou fecha, errei bastante repete no dia seguinte', async () => {
    const m = await createSubject(store, U, { name: 'Cálculo' });
    await recordStudy(store, U, { subjectId: m.id, name: 'Derivadas', studiedOn: '2026-11-03' });
    const [r] = (await listStudies(store, U, { today: HOJE })).due;
    expect(r).toMatchObject({ topic: 'Derivadas', subject: 'Cálculo', step: 1, dueDate: '2026-11-04' });
    await answerReview(store, U, r.id, { result: 'HARD', today: HOJE });
    const depois = await listStudies(store, U, { today: '2026-11-05' });
    expect(depois.due.map((x) => [x.topic, x.step, x.dueDate])).toEqual([['Derivadas', 1, '2026-11-05']]);
    await answerReview(store, U, depois.due[0].id, { result: 'OK', today: '2026-11-05' });
    expect((await listStudies(store, U, { today: '2026-11-05' })).due).toEqual([]);
  });
  test('matéria com nome repetido é recusada; excluir a matéria apaga assuntos e revisões', async () => {
    const m = await createSubject(store, U, { name: 'Inglês' });
    expect((await erro(createSubject(store, U, { name: ' inglês ' }))).code).toBe('NAME_TAKEN');
    await recordStudy(store, U, { subjectId: m.id, name: 'Phrasal verbs', studiedOn: HOJE });
    await deleteSubject(store, U, m.id);
    expect(await store.transaction((tx) => tx.reviews.findMany({ userId: U }))).toEqual([]);
    expect((await erro(deleteSubject(store, 'u2', m.id))).code).toBe('NOT_FOUND');
  });
});

describe('sequências (quando... então...)', () => {
  test('presa a uma repetição, marca o dia e mostra os últimos 10 dias', async () => {
    const r = await createRoutine(store, U, { name: 'Almoço', startMinutes: 720, endMinutes: 780, frequency: 'DAILY', startDate: '2026-10-20' }, now);
    const c = await createChain(store, U, { anchorSeriesId: r.seriesId, action: '20 min de flashcards', minutes: 20 });
    await logChain(store, U, c.id, { date: '2026-11-03', done: true });
    await logChain(store, U, c.id, { date: HOJE, done: true });
    const [lista] = await listChains(store, U, { today: HOJE });
    expect(lista).toMatchObject({ anchor: 'Almoço', anchorStart: 720, anchorEnd: 780, action: '20 min de flashcards', doneToday: true });
    expect(lista.last10).toEqual([false, false, false, false, false, false, false, false, true, true]);
    await logChain(store, U, c.id, { date: HOJE, done: false });
    expect((await listChains(store, U, { today: HOJE }))[0].doneToday).toBe(false);
  });
  test('âncora de outra pessoa ou inexistente é recusada; excluir apaga', async () => {
    const alheia = await createRoutine(store, 'u2', { name: 'X', startMinutes: 720, endMinutes: 780, frequency: 'DAILY', startDate: HOJE }, now);
    expect((await erro(createChain(store, U, { anchorSeriesId: alheia.seriesId, action: 'Ler' }))).fields.anchorSeriesId).toBeTruthy();
    const r = await createRoutine(store, U, { name: 'Jantar', startMinutes: 1170, endMinutes: 1200, frequency: 'DAILY', startDate: HOJE }, now);
    expect((await erro(createChain(store, U, { anchorSeriesId: r.seriesId, action: '' }))).fields.action).toBeTruthy();
    const c = await createChain(store, U, { anchorSeriesId: r.seriesId, action: 'Planejar amanhã' });
    await deleteChain(store, U, c.id);
    expect(await listChains(store, U, { today: HOJE })).toEqual([]);
  });
});

describe('constância e revisão da semana', () => {
  test('mapa de dias com total e concluídas, escudos e melhores períodos', async () => {
    const manha = await ativ('Manhã', '2026-11-02', 420, 480);
    const tarde = await ativ('Tarde', '2026-11-02', 840, 900);
    const noite = await ativ('Noite', '2026-11-03', 1260, 1290);
    await setStatus(store, U, noite.id, { status: 'NOT_DONE' });
    const c = await getConsistency(store, U, { today: HOJE, weeks: 2 });
    expect(c.days).toHaveLength(14);
    expect(c.days.at(-1).date).toBe(HOJE);
    expect(c.days.find((d) => d.date === '2026-11-02')).toMatchObject({ total: 2, done: 2 });
    expect(c.days.find((d) => d.date === '2026-11-03')).toMatchObject({ total: 1, done: 0 });
    expect(c.periods).toEqual({ morning: 100, afternoon: 100, night: 0 });
    expect(c.streak).toMatchObject({ current: 0, best: 1, shields: 0 });
    expect(manha.status).toBe('DONE');
    expect(tarde.status).toBe('DONE');
  });
  test('hábitos: dias concluídos de cada repetição, rumo aos 66', async () => {
    await createRoutine(store, U, { name: 'Acordar', startMinutes: 390, endMinutes: 420, frequency: 'DAILY', startDate: '2026-10-25' }, now);
    const { habits } = await getConsistency(store, U, { today: HOJE, weeks: 2 });
    expect(habits).toEqual([{ id: expect.any(String), name: 'Acordar', doneDays: 10, goal: 66, automatic: false }]);
  });
  test('revisão da semana: percentual até hoje, dia mais fraco, meta atrasada e reflexão salva no domingo', async () => {
    const estudos = await createCategory(store, U, { name: 'Leitura', color: 'OCRE', weeklyGoalMinutes: 360 });
    await ativ('Ler', '2026-11-02', 840, 900, { categoryId: estudos.id });
    const b = await ativ('Inglês', '2026-11-03', 930, 990);
    await setStatus(store, U, b.id, { status: 'NOT_DONE' });
    const mover = await ativ('Mover', '2026-11-03', 1000, 1030);
    await updateActivity(store, U, mover.id, { startMinutes: 1040, endMinutes: 1070 }, now);
    await saveDayNote(store, U, '2026-11-08', { weekReflection: 'Nada difícil depois das 18h.' });
    const w = await getWeekReview(store, U, { weekStart: '2026-11-02', today: HOJE });
    expect(w.percent).toBe(67);
    expect(w.weakestDay).toMatchObject({ date: '2026-11-03', percent: 50 });
    expect(w.behindGoals).toEqual([{ categoryId: estudos.id, label: 'Leitura', missingMinutes: 300 }]);
    expect(w.mostMoved).toEqual({ name: 'Mover', times: 1 });
    expect(w.reflection).toBe('Nada difícil depois das 18h.');
    expect(w.reflectionDate).toBe('2026-11-08');
  });
});
