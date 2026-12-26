import { addDays } from '@plannio/shared/dates';
import { ensureOccurrences } from '@plannio/shared/core/routines';

// Rotina de exemplo das telas de referência, com 12 dias de ofensiva até ontem.
const ROUTINES = [
  ['Acordar', 'Pessoal', 390, 420, 'WEEKDAYS'],
  ['Café da manhã', 'Pessoal', 420, 450, 'WEEKDAYS'],
  ['Ir para a faculdade', 'Faculdade', 450, 480, 'WEEKDAYS'],
  ['Faculdade', 'Faculdade', 480, 720, 'WEEKDAYS', { isFixed: true }],
  ['Almoço', 'Pessoal', 720, 780, 'DAILY'],
  ['Hora de estudar', 'Estudos', 840, 930, 'SPECIFIC_DAYS', { weekdays: [1, 3, 5], steps: ['Revisar a aula de hoje', 'Fazer os exercícios'] }],
  ['Inglês', 'Estudos', 930, 990, 'SPECIFIC_DAYS', { weekdays: [2, 3, 4] }],
  ['Academia', 'Saúde', 1020, 1110, 'SPECIFIC_DAYS', { weekdays: [1, 3, 5], isFixed: true }],
  ['Acordar', 'Pessoal', 540, 570, 'SPECIFIC_DAYS', { weekdays: [0, 6] }],
  ['Leitura', 'Pessoal', 600, 660, 'SPECIFIC_DAYS', { weekdays: [0, 6] }],
  ['Jantar', 'Pessoal', 1170, 1200, 'DAILY'],
  ['Dormir', 'Pessoal', 1350, 1380, 'DAILY'],
];
const STREAK_DAYS = 12;

export async function seedDemo(store, userId, now) {
  const start = addDays(now.date, -STREAK_DAYS);
  await store.transaction(async (tx) => {
    const cats = await tx.categories.findMany({ userId });
    const catId = (name) => cats.find((c) => c.name === name)?.id ?? null;
    for (const c of cats) {
      if (c.name === 'Estudos') await tx.categories.update(c.id, { weeklyGoalMinutes: 360 });
      if (c.name === 'Saúde') await tx.categories.update(c.id, { weeklyGoalMinutes: 270 });
    }
    for (const [name, cat, s, e, frequency, extra = {}] of ROUTINES) {
      await tx.routines.insert({
        userId, name, description: null, categoryId: catId(cat), priority: null, isFixed: Boolean(extra.isFixed),
        startMinutes: s, endMinutes: e, steps: extra.steps || [], frequency, weekdays: extra.weekdays || [],
        intervalValue: null, intervalUnit: null, startDate: start, endDate: null, generatedUntil: null, cancelledFrom: null,
      });
    }
    await ensureOccurrences(tx, userId, now.date);
    for (const a of await tx.activities.findMany({ userId, date: { lte: now.date } })) {
      if (a.date < now.date || a.endMinutes <= now.minutes) await tx.activities.update(a.id, { status: 'DONE' });
    }

    // Estudos: assuntos estudados em dias diferentes, para haver revisões feitas, de hoje e dos próximos dias.
    const INTERVALOS = [1, 3, 7, 14];
    for (const [materia, assuntos] of [['Física', [['Leis de Newton', 7]]], ['Cálculo', [['Derivadas', 1], ['Limites', 0]]], ['Inglês', [['Phrasal verbs', 3]]]]) {
      const s = await tx.subjects.insert({ userId, name: materia });
      for (const [nome, diasAtras] of assuntos) {
        const estudado = addDays(now.date, -diasAtras);
        const t = await tx.topics.insert({ userId, subjectId: s.id, name: nome, studiedOn: estudado });
        for (const [i, d] of INTERVALOS.entries()) {
          const due = addDays(estudado, d);
          await tx.reviews.insert({ userId, topicId: t.id, step: i + 1, dueDate: due, doneOn: due < now.date ? due : null, result: due < now.date ? 'OK' : null });
        }
      }
    }

    // Sequência presa ao almoço, feita em quase todos os últimos dias.
    const almoco = (await tx.routines.findMany({ userId })).find((r) => r.name === 'Almoço');
    const seq = await tx.chains.insert({ userId, anchorSeriesId: almoco.seriesId ?? almoco.id, action: '20 min de flashcards', minutes: 20 });
    for (let d = 1; d <= 9; d += 1) if (d !== 4) await tx.chainLogs.insert({ userId, chainId: seq.id, date: addDays(now.date, -d) });

    // Prioridades e intenção de hoje, do ritual da manhã.
    const hoje = (await tx.activities.findMany({ userId, date: now.date })).sort((a, b) => a.startMinutes - b.startMinutes);
    const prioridades = hoje.filter((a) => ['Hora de estudar', 'Inglês', 'Academia', 'Leitura'].includes(a.name)).slice(0, 3).map((a) => a.id);
    await tx.dayNotes.insert({ userId, date: now.date, priorities: prioridades, intention: 'Terminar os exercícios antes do jantar.', energy: null, reflection: null, weekReflection: null });
  });
}
