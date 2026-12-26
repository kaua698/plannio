import { addDays } from '../dates.js';
import { AppError, invalid, notFound } from './errors.js';
import { requireDate, tooLong } from './validate.js';

// Estudos com revisão espaçada: ao registrar um assunto, as revisões ficam marcadas para 1, 3, 7 e 14 dias depois.
// Espaçar o estudo e testar a memória são as técnicas mais bem avaliadas na revisão de Dunlosky e colegas (2013).
export const INTERVALOS = [1, 3, 7, 14];
export const STUDY_LIMITS = { subject: 60, topic: 120 };
const RESULTS = ['OK', 'HARD'];

function texto(v, max, fields, k, msg) {
  if (typeof v !== 'string' || !v.trim()) fields[k] = msg;
  else if (v.trim().length > max) fields[k] = tooLong(max);
}

export async function createSubject(store, userId, { name } = {}) {
  const fields = {};
  texto(name, STUDY_LIMITS.subject, fields, 'name', 'Informe o nome da matéria.');
  if (Object.keys(fields).length) throw invalid(fields);
  return store.transaction(async (tx) => {
    const igual = (await tx.subjects.findMany({ userId })).find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
    if (igual) throw new AppError(409, 'NAME_TAKEN', 'Já existe uma matéria com esse nome.', { name: 'Já existe uma matéria com esse nome.' });
    const s = await tx.subjects.insert({ userId, name: name.trim() });
    return { id: s.id, name: s.name, topics: 0 };
  });
}

export async function deleteSubject(store, userId, id) {
  return store.transaction(async (tx) => {
    const s = await tx.subjects.findOne({ id, userId });
    if (!s) throw notFound('Esta matéria não foi encontrada.');
    for (const t of await tx.topics.findMany({ userId, subjectId: id })) await tx.reviews.removeMany({ topicId: t.id });
    await tx.topics.removeMany({ subjectId: id });
    await tx.subjects.remove(id);
  });
}

export async function recordStudy(store, userId, { subjectId, name, studiedOn } = {}) {
  requireDate(studiedOn, 'studiedOn');
  const fields = {};
  texto(name, STUDY_LIMITS.topic, fields, 'name', 'Informe o assunto que você estudou.');
  if (Object.keys(fields).length) throw invalid(fields);
  return store.transaction(async (tx) => {
    const s = typeof subjectId === 'string' ? await tx.subjects.findOne({ id: subjectId, userId }) : null;
    if (!s) throw invalid({ subjectId: 'Escolha uma matéria.' });
    const t = await tx.topics.insert({ userId, subjectId: s.id, name: name.trim(), studiedOn });
    for (const [i, dias] of INTERVALOS.entries()) {
      await tx.reviews.insert({ userId, topicId: t.id, step: i + 1, dueDate: addDays(studiedOn, dias), doneOn: null, result: null });
    }
    return { id: t.id, name: t.name, subjectId: s.id, studiedOn };
  });
}

// "Acertei" fecha a revisão. "Errei bastante" também fecha, e marca a mesma etapa de novo para o dia seguinte.
export async function answerReview(store, userId, id, { result, today } = {}) {
  requireDate(today, 'today');
  if (!RESULTS.includes(result)) throw invalid({ result: 'Diga como foi a revisão.' });
  return store.transaction(async (tx) => {
    const r = await tx.reviews.findOne({ id, userId });
    if (!r) throw notFound('Esta revisão não foi encontrada.');
    if (r.doneOn) throw invalid({ result: 'Esta revisão já foi feita.' });
    await tx.reviews.update(r.id, { doneOn: today, result });
    if (result === 'HARD') await tx.reviews.insert({ userId, topicId: r.topicId, step: r.step, dueDate: addDays(today, 1), doneOn: null, result: null });
    return { id: r.id, doneOn: today, result };
  });
}

export async function listStudies(store, userId, { today } = {}) {
  requireDate(today, 'today');
  return store.transaction(async (tx) => {
    const subjects = await tx.subjects.findMany({ userId });
    const topics = await tx.topics.findMany({ userId });
    const pendentes = (await tx.reviews.findMany({ userId, doneOn: null }));
    const topicDe = new Map(topics.map((t) => [t.id, t]));
    const subjectDe = new Map(subjects.map((s) => [s.id, s]));
    const due = pendentes.filter((r) => r.dueDate <= today && topicDe.has(r.topicId))
      .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : b.step - a.step))
      .map((r) => {
        const t = topicDe.get(r.topicId);
        return { id: r.id, topicId: t.id, topic: t.name, subject: subjectDe.get(t.subjectId)?.name ?? '', step: r.step, steps: INTERVALOS.length, dueDate: r.dueDate };
      });
    const upcoming = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i + 1);
      return { date, count: pendentes.filter((r) => r.dueDate === date).length };
    });
    return {
      subjects: subjects.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((s) => ({ id: s.id, name: s.name, topics: topics.filter((t) => t.subjectId === s.id).length })),
      due,
      upcoming,
    };
  });
}
