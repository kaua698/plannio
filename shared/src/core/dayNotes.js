import { invalid } from './errors.js';
import { requireDate, tooLong } from './validate.js';

// Anotações de um dia: prioridades e intenção (ritual da manhã), energia e reflexão (fechar o dia),
// e a reflexão da semana, guardada no domingo.
export const NOTE_LIMITS = { priorities: 3, intention: 200, reflection: 1000 };
const TEXTOS = { intention: NOTE_LIMITS.intention, reflection: NOTE_LIMITS.reflection, weekReflection: NOTE_LIMITS.reflection };

const vazia = (date) => ({ date, priorities: [], intention: null, energy: null, reflection: null, weekReflection: null });
const pub = (n) => ({
  date: n.date, priorities: n.priorities || [], intention: n.intention ?? null, energy: n.energy ?? null,
  reflection: n.reflection ?? null, weekReflection: n.weekReflection ?? null,
});

export async function noteOf(tx, userId, date) {
  const n = await tx.dayNotes.findOne({ userId, date });
  return n ? pub(n) : vazia(date);
}

export async function getDayNote(store, userId, date) {
  requireDate(date, 'date');
  return store.transaction((tx) => noteOf(tx, userId, date));
}

export async function saveDayNote(store, userId, date, input = {}) {
  requireDate(date, 'date');
  return store.transaction(async (tx) => {
    const fields = {};
    const data = {};
    if ('priorities' in input) {
      const ids = input.priorities;
      if (!Array.isArray(ids) || ids.some((x) => typeof x !== 'string')) fields.priorities = 'Escolha as prioridades da lista.';
      else if (new Set(ids).size > NOTE_LIMITS.priorities) fields.priorities = 'Escolha até 3 prioridades.';
      else {
        const unicos = [...new Set(ids)];
        const doDia = await tx.activities.findMany({ userId, date, id: { in: unicos } });
        if (doDia.length !== unicos.length) fields.priorities = 'As prioridades precisam ser atividades deste dia.';
        else data.priorities = unicos;
      }
    }
    for (const [k, max] of Object.entries(TEXTOS)) {
      if (!(k in input)) continue;
      const v = input[k];
      if (v != null && typeof v !== 'string') fields[k] = 'Escreva um texto.';
      else if (v && v.trim().length > max) fields[k] = tooLong(max);
      else data[k] = v && v.trim() ? v.trim() : null;
    }
    if ('energy' in input) {
      const e = input.energy;
      if (e != null && !(Number.isInteger(e) && e >= 1 && e <= 5)) fields.energy = 'Escolha a energia de 1 a 5.';
      else data.energy = e ?? null;
    }
    if (Object.keys(fields).length) throw invalid(fields);
    const atual = await tx.dayNotes.findOne({ userId, date });
    const salvo = atual
      ? await tx.dayNotes.update(atual.id, data)
      : await tx.dayNotes.insert({ ...vazia(date), ...data, userId });
    return pub(salvo);
  });
}
