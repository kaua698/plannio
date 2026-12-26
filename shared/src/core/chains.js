import { addDays } from '../dates.js';
import { invalid, notFound } from './errors.js';
import { requireDate, tooLong } from './validate.js';

// Sequências "quando... então...": uma ação nova presa a uma repetição que a pessoa já cumpre.
// Planos nesse formato (intenções de implementação) costumam ajudar a cumprir o que se planejou.
export const CHAIN_LIMITS = { action: 120 };

const ativa = (r, today) => r.startDate <= today && (!r.endDate || r.endDate >= today) && (!r.cancelledFrom || r.cancelledFrom > today);

// O trecho da repetição que vale hoje; sem nenhum valendo, o mais recente.
async function ancora(tx, userId, seriesId, today) {
  const trechos = (await tx.routines.findMany({ userId })).filter((r) => (r.seriesId ?? r.id) === seriesId);
  if (!trechos.length) return null;
  return trechos.find((r) => ativa(r, today)) || trechos.sort((a, b) => (a.startDate < b.startDate ? 1 : -1))[0];
}

export async function createChain(store, userId, { anchorSeriesId, action, minutes = null } = {}) {
  const fields = {};
  if (typeof action !== 'string' || !action.trim()) fields.action = 'Diga o que você vai fazer.';
  else if (action.trim().length > CHAIN_LIMITS.action) fields.action = tooLong(CHAIN_LIMITS.action);
  if (minutes != null && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= 240)) fields.minutes = 'Informe de 1 a 240 minutos.';
  return store.transaction(async (tx) => {
    const r = typeof anchorSeriesId === 'string' ? await ancora(tx, userId, anchorSeriesId, '0000-00-00') : null;
    if (!r) fields.anchorSeriesId = 'Escolha uma das suas repetições.';
    if (Object.keys(fields).length) throw invalid(fields);
    const c = await tx.chains.insert({ userId, anchorSeriesId, action: action.trim(), minutes });
    return { id: c.id };
  });
}

export async function deleteChain(store, userId, id) {
  return store.transaction(async (tx) => {
    const c = await tx.chains.findOne({ id, userId });
    if (!c) throw notFound('Esta sequência não foi encontrada.');
    await tx.chainLogs.removeMany({ chainId: id });
    await tx.chains.remove(id);
  });
}

export async function logChain(store, userId, id, { date, done } = {}) {
  requireDate(date, 'date');
  return store.transaction(async (tx) => {
    const c = await tx.chains.findOne({ id, userId });
    if (!c) throw notFound('Esta sequência não foi encontrada.');
    const log = await tx.chainLogs.findOne({ chainId: id, date });
    if (done && !log) await tx.chainLogs.insert({ userId, chainId: id, date });
    if (!done && log) await tx.chainLogs.remove(log.id);
    return { id, date, done: Boolean(done) };
  });
}

export async function listChains(store, userId, { today } = {}) {
  requireDate(today, 'today');
  return store.transaction(async (tx) => {
    const lista = [];
    for (const c of await tx.chains.findMany({ userId })) {
      const r = await ancora(tx, userId, c.anchorSeriesId, today);
      const feitos = new Set((await tx.chainLogs.findMany({ chainId: c.id, date: { gte: addDays(today, -9), lte: today } })).map((l) => l.date));
      lista.push({
        id: c.id, anchorSeriesId: c.anchorSeriesId, anchor: r?.name ?? 'Repetição encerrada', anchorStart: r?.startMinutes ?? null, anchorEnd: r?.endMinutes ?? null,
        action: c.action, minutes: c.minutes ?? null, doneToday: feitos.has(today),
        last10: Array.from({ length: 10 }, (_, i) => feitos.has(addDays(today, i - 9))),
      });
    }
    return lista.sort((a, b) => (a.anchorStart ?? 9999) - (b.anchorStart ?? 9999));
  });
}
