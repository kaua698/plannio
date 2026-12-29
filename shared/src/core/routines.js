import { addDays, isDate } from '../dates.js';
import { occurrencesBetween } from '../recurrence.js';
import { invalid, notFound } from './errors.js';
import {
  findOverlaps, loadOwned, normalize, occupies, overlapError, present, recordChange, removeActivityInTx, replaceSteps,
  setDeleteHook, setEnsureOccurrences, setUpdateHook, updateInTx,
} from './activities.js';
import { checkSteps, checkWithinTwoYears, isMinute, requireDate, requireNow } from './validate.js';

const FREQUENCIES = ['DAILY', 'WEEKDAYS', 'SPECIFIC_DAYS', 'CUSTOM'];
const OVERLAP_WINDOW_DAYS = 14;
const TEMPLATE_KEYS = ['name', 'description', 'categoryId', 'priority', 'isFixed', 'startMinutes', 'endMinutes'];
const RULE_KEYS = ['frequency', 'weekdays', 'intervalValue', 'intervalUnit', 'endDate'];

const pub = (r) => ({
  id: r.id, name: r.name, description: r.description ?? null, categoryId: r.categoryId ?? null, priority: r.priority ?? null,
  isFixed: Boolean(r.isFixed), startMinutes: r.startMinutes, endMinutes: r.endMinutes, steps: r.steps || [],
  frequency: r.frequency, weekdays: r.weekdays || [], intervalValue: r.intervalValue ?? null, intervalUnit: r.intervalUnit ?? null,
  startDate: r.startDate, endDate: r.endDate ?? null, cancelledFrom: r.cancelledFrom ?? null, seriesId: r.seriesId ?? r.id,
});

const loadRoutine = async (tx, userId, id) => {
  const r = await tx.routines.findOne({ id, userId });
  if (!r) throw notFound('Esta repetição não foi encontrada.');
  return r;
};

function checkRule(rule) {
  const fields = {};
  if (!FREQUENCIES.includes(rule.frequency)) fields.frequency = 'Escolha como a ação se repete.';
  const wd = rule.weekdays || [];
  if (!Array.isArray(wd) || wd.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) fields.weekdays = 'Dias da semana inválidos.';
  if (rule.frequency === 'SPECIFIC_DAYS' && !wd.length) fields.weekdays = 'Escolha pelo menos um dia.';
  if (rule.frequency === 'CUSTOM') {
    if (!Number.isInteger(rule.intervalValue) || rule.intervalValue < 1 || rule.intervalValue > 52) fields.intervalValue = 'Informe um intervalo entre 1 e 52.';
    if (!['DAY', 'WEEK'].includes(rule.intervalUnit)) fields.intervalUnit = 'Escolha dias ou semanas.';
  }
  if (rule.endDate != null && (!isDate(rule.endDate) || rule.endDate < rule.startDate)) fields.endDate = 'A data final precisa ser depois do início.';
  if (!isMinute(rule.startMinutes) || !isMinute(rule.endMinutes) || rule.endMinutes <= rule.startMinutes) {
    fields.endMinutes = 'O término precisa ser depois do início.';
  }
  if (Object.keys(fields).length) throw invalid(fields);
}

// Gera as ocorrências que faltam até untilDate, como linhas reais em activities.
export async function ensureOccurrences(tx, userId, untilDate) {
  const routines = await tx.routines.findMany({ userId });
  for (const r of routines) {
    if (r.generatedUntil && r.generatedUntil >= untilDate) continue;
    const from = r.generatedUntil ? addDays(r.generatedUntil, 1) : r.startDate;
    const dates = occurrencesBetween(r, from, untilDate);
    if (dates.length) {
      const existing = new Set((await tx.activities.findMany({ userId, routineId: r.id, occurrenceDate: { gte: from, lte: untilDate } }))
        .map((a) => a.occurrenceDate));
      for (const date of dates) {
        if (existing.has(date)) continue;
        await insertOccurrence(tx, userId, r, date);
      }
    }
    await tx.routines.update(r.id, { generatedUntil: untilDate });
  }
}
setEnsureOccurrences(ensureOccurrences);

async function insertOccurrence(tx, userId, r, date, status = 'PENDING') {
  const a = await tx.activities.insert({
    userId, name: r.name, description: r.description ?? null, categoryId: r.categoryId ?? null, priority: r.priority ?? null,
    isFixed: Boolean(r.isFixed), date, startMinutes: r.startMinutes, endMinutes: r.endMinutes, estimatedMinutes: null,
    status, actualStart: null, actualEnd: null, routineId: r.id, occurrenceDate: date, exceptionKind: 'NONE', version: 1,
  });
  await replaceSteps(tx, a.id, r.steps || []);
}

async function checkRoutineOverlaps(tx, userId, rule, now, excludeIds = [], extraDate = null) {
  const from = rule.startDate > now.date ? rule.startDate : now.date;
  const to = addDays(from, OVERLAP_WINDOW_DAYS - 1);
  await ensureOccurrences(tx, userId, to);
  const found = [];
  const extra = extraDate && extraDate >= now.date ? [extraDate] : [];
  for (const date of [...extra, ...occurrencesBetween(rule, from, to)]) {
    const o = await findOverlaps(tx, userId, { date, start: rule.startMinutes, end: rule.endMinutes, excludeIds });
    found.push(...o.filter((x) => !excludeIds.includes(x.id)));
  }
  if (found.length) throw overlapError(found);
}

// Ocorrências criadas agora para dias que já passaram entram como concluídas, como uma atividade avulsa no passado.
async function markNewPastDone(tx, userId, routineId, fromDate, now, existingIds) {
  if (fromDate >= now.date) return;
  await ensureOccurrences(tx, userId, addDays(now.date, -1));
  const passadas = await tx.activities.findMany({ userId, routineId, occurrenceDate: { gte: fromDate, lt: now.date } });
  for (const a of passadas) if (!existingIds.has(a.id) && a.status === 'PENDING') await tx.activities.update(a.id, { status: 'DONE' });
}

async function insertRoutine(tx, userId, template, rule, seriesId = null) {
  const r = await tx.routines.insert({
    userId, ...template, frequency: rule.frequency, weekdays: rule.weekdays || [], intervalValue: rule.intervalValue ?? null,
    intervalUnit: rule.intervalUnit ?? null, startDate: rule.startDate, endDate: rule.endDate ?? null, generatedUntil: null, cancelledFrom: null,
    seriesId,
  });
  return seriesId ? r : tx.routines.update(r.id, { seriesId: r.id });
}

// Uma repetição pode ter vários trechos, criados a cada "este e os próximos". Repetições antigas, de antes
// da coluna seriesId, usam o próprio id como série.
const serieDe = (r) => r.seriesId ?? r.id;
const cancelada = (r) => Boolean(r.cancelledFrom && r.cancelledFrom <= r.startDate);
async function trechos(tx, userId, r) {
  const sid = serieDe(r);
  const lista = await tx.routines.findMany({ userId, seriesId: sid });
  const raiz = lista.some((x) => x.id === sid) ? null : await tx.routines.findOne({ id: sid, userId });
  const todos = [...lista, ...(raiz ? [raiz] : []), ...(lista.some((x) => x.id === r.id) || raiz?.id === r.id ? [] : [r])];
  return todos.filter((x) => !cancelada(x)).sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
}
const trechoDe = (serie, date, padrao) => [...serie].reverse().find((x) => x.startDate <= date) || padrao;
const depoisDe = (serie, r, date) => serie.filter((x) => x.id !== r.id && x.startDate > date);
const mudouHorario = (a, b) => a.startMinutes !== b.startMinutes || a.endMinutes !== b.endMinutes;
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export async function createRoutine(store, userId, input, now) {
  requireNow(now);
  return store.transaction(async (tx) => {
    let template;
    let startDate = input.startDate;
    let source = null;
    if (input.fromActivityId) {
      source = await loadOwned(tx, userId, input.fromActivityId);
      if (source.routineId || !source.date) throw invalid({ fromActivityId: 'Escolha uma atividade avulsa com horário.' });
      template = {
        name: source.name, description: source.description ?? null, categoryId: source.categoryId ?? null, priority: source.priority ?? null,
        isFixed: Boolean(source.isFixed), startMinutes: source.startMinutes, endMinutes: source.endMinutes,
        steps: (await tx.steps.findMany({ activityId: source.id })).sort((x, y) => x.position - y.position).map((s) => s.text),
      };
      startDate = source.date;
    } else {
      const data = await normalize(tx, userId, { ...input, date: input.startDate }, now);
      template = { ...Object.fromEntries(TEMPLATE_KEYS.map((k) => [k, data[k] ?? null])), isFixed: Boolean(input.isFixed),
        steps: (input.steps || []).map((s) => (typeof s === 'string' ? s : s.text)).filter((s) => s && s.trim()) };
    }
    requireDate(startDate, 'startDate');
    checkWithinTwoYears(startDate, now.date, 'startDate');
    const rule = { ...template, ...Object.fromEntries(RULE_KEYS.map((k) => [k, input[k] ?? null])), startDate };
    checkRule(rule);
    // Criada num dia fora da regra (ex.: numa sexta, para seg e qua), a atividade continua no dia em que foi salva,
    // como acontece ao transformar uma atividade avulsa.
    const diaExtra = !source && occurrencesBetween(rule, startDate, startDate).length === 0 ? startDate : null;
    if (!input.allowOverlap) await checkRoutineOverlaps(tx, userId, rule, now, source ? [source.id] : [], diaExtra);
    const r = await insertRoutine(tx, userId, template, rule);
    if (diaExtra) await insertOccurrence(tx, userId, r, diaExtra, diaExtra < now.date ? 'DONE' : 'PENDING');
    if (source) await tx.activities.update(source.id, { routineId: r.id, occurrenceDate: source.date, exceptionKind: 'NONE', version: source.version + 1 });
    await markNewPastDone(tx, userId, r.id, startDate, now, new Set(source ? [source.id] : []));
    return pub(r);
  });
}

export async function listRoutines(store, userId) {
  return store.transaction(async (tx) => (await tx.routines.findMany({ userId }))
    .sort((x, y) => x.startMinutes - y.startMinutes).map(pub));
}

export async function getRoutine(store, userId, id) {
  return store.transaction(async (tx) => pub(await loadRoutine(tx, userId, id)));
}

// "Este e os próximos": encerra a regra antiga na véspera e cria uma nova a partir de fromDate.
// fromDate pode estar no passado: o dia editado e os dias que já passaram recebem a mudança e mantêm o status.
// Nos trechos seguintes da mesma repetição: mudança de dias ou intervalo substitui todos eles; mudança de
// nome, horário, descrição e afins é aplicada em cada um, mantendo os dias de cada trecho.
async function splitInTx(tx, userId, r0, fromDate, input, now, { editedId = null, cascata = true } = {}) {
  requireDate(fromDate, 'fromDate');
  const serie = cascata ? await trechos(tx, userId, r0) : [r0];
  const r = cascata ? trechoDe(serie, fromDate, r0) : r0;
  const depois = cascata ? depoisDe(serie, r, fromDate) : [];
  const mudaRegra = RULE_KEYS.some((k) => k in input);
  if (fromDate < r.startDate) throw invalid({ fromDate: 'Escolha uma data a partir do início da repetição.' });
  const stepErrors = {};
  if ('steps' in input) checkSteps(input.steps, stepErrors);
  if (Object.keys(stepErrors).length) throw invalid(stepErrors);
  const cleaned = Object.fromEntries(Object.entries(input).filter(([k]) => TEMPLATE_KEYS.includes(k) || k === 'steps'));
  const data = Object.keys(cleaned).some((k) => k !== 'steps' && k !== 'isFixed')
    ? await normalize(tx, userId, { name: r.name, ...cleaned, date: fromDate, startMinutes: cleaned.startMinutes ?? r.startMinutes, endMinutes: cleaned.endMinutes ?? r.endMinutes }, now)
    : {};
  const template = Object.fromEntries(TEMPLATE_KEYS.map((k) => [k, k in data ? data[k] : r[k] ?? null]));
  if ('isFixed' in input) template.isFixed = Boolean(input.isFixed);
  template.steps = 'steps' in input ? (input.steps || []).map((s) => (typeof s === 'string' ? s : s.text)).filter(Boolean) : r.steps || [];
  const fimDaSerie = mudaRegra && depois.length ? depois[depois.length - 1].endDate ?? null : r.endDate;
  const rule = { ...template, frequency: r.frequency, weekdays: r.weekdays, intervalValue: r.intervalValue, intervalUnit: r.intervalUnit,
    endDate: fimDaSerie, ...Object.fromEntries(RULE_KEYS.filter((k) => k in input).map((k) => [k, input[k] ?? null])), startDate: fromDate };
  // "Parar de repetir" continua valendo no trecho novo.
  const parada = (mudaRegra && depois.length ? depois[depois.length - 1] : r).cancelledFrom;
  if (parada && !(rule.endDate && rule.endDate < parada)) rule.endDate = addDays(parada, -1);
  // Sem mudar a regra, o intervalo segue contando do mesmo ponto: o trecho começa na próxima data em que ela já aconteceria.
  if (!mudaRegra && !editedId && r.frequency === 'CUSTOM') {
    const [proxima] = occurrencesBetween({ ...r, endDate: rule.endDate, cancelledFrom: null }, fromDate, addDays(fromDate, 7 * 52));
    if (proxima) rule.startDate = proxima;
  }
  checkRule(rule);

  const dayBefore = addDays(fromDate, -1);
  await ensureOccurrences(tx, userId, dayBefore);
  const future = await tx.activities.findMany({ userId, routineId: r.id, occurrenceDate: { gte: fromDate } });
  if (mudaRegra) for (const x of depois) future.push(...await tx.activities.findMany({ userId, routineId: x.id, occurrenceDate: { gte: fromDate } }));
  const naRegraNova = (a) => occurrencesBetween(rule, a.occurrenceDate, a.occurrenceDate).length > 0;
  // Dias com registro no histórico são atualizados no lugar, para o registro não sumir junto com a linha.
  const comHistorico = new Set((await tx.changes.findMany({ userId, activityId: { in: future.map((a) => a.id) } })).map((c) => c.activityId));
  const inPlace = future.filter((a) => a.id === editedId
    || (a.exceptionKind === 'NONE' && (a.occurrenceDate < now.date || comHistorico.has(a.id)) && (a.status !== 'PENDING' || naRegraNova(a))));
  const keep = future.filter((a) => !inPlace.includes(a) && (a.exceptionKind !== 'NONE' || a.status !== 'PENDING'));
  for (const a of future) if (!keep.includes(a) && !inPlace.includes(a)) await removeActivityInTx(tx, a);
  if (fromDate <= r.startDate) await tx.routines.update(r.id, { endDate: r.startDate, cancelledFrom: r.startDate });
  else await tx.routines.update(r.id, { endDate: dayBefore, generatedUntil: dayBefore });
  if (mudaRegra) for (const x of depois) await tx.routines.update(x.id, { endDate: x.startDate, cancelledFrom: x.startDate });
  if (!input.allowOverlap) await checkRoutineOverlaps(tx, userId, rule, now, [...keep, ...inPlace].map((a) => a.id));
  const next = await insertRoutine(tx, userId, template, rule, serieDe(r));
  for (const a of keep) await tx.activities.update(a.id, { routineId: next.id });
  for (const a of inPlace) {
    const { steps, ...campos } = template;
    const saved = await tx.activities.update(a.id, { ...campos, routineId: next.id, exceptionKind: 'NONE', version: a.version + 1 });
    await replaceSteps(tx, a.id, steps);
    if (a.id === editedId && mudouHorario(a, saved)) await recordChange(tx, a, saved, 'MANUAL_EDIT');
  }
  // Editada pela tela Repetições (sem um dia clicado): registra o primeiro dia que muda de horário.
  if (cascata && !editedId && mudouHorario(r, template)) {
    await ensureOccurrences(tx, userId, addDays(fromDate, OVERLAP_WINDOW_DAYS - 1));
    const [primeiro] = (await tx.activities.findMany({ userId, routineId: next.id, occurrenceDate: { gte: fromDate } }))
      .filter((a) => a.exceptionKind === 'NONE').sort((x, y) => (x.occurrenceDate < y.occurrenceDate ? -1 : 1));
    if (primeiro) await recordChange(tx, { ...primeiro, startMinutes: r.startMinutes, endMinutes: r.endMinutes }, primeiro, 'MANUAL_EDIT');
  }
  await markNewPastDone(tx, userId, next.id, fromDate, now, new Set([...keep, ...inPlace].map((a) => a.id)));
  if (!mudaRegra && depois.length) {
    const mudou = Object.fromEntries([...TEMPLATE_KEYS, 'steps'].filter((k) => k in input && !igual(k === 'steps' ? template.steps : template[k], r[k])).map((k) => [k, input[k]]));
    if (Object.keys(mudou).length) {
      for (const x of depois) await splitInTx(tx, userId, x, x.startDate, { ...mudou, allowOverlap: true }, now, { cascata: false });
    }
  }
  return next;
}

export async function updateRoutine(store, userId, id, input, now) {
  requireNow(now);
  requireDate(input.fromDate, 'fromDate');
  checkWithinTwoYears(input.fromDate, now.date, 'fromDate');
  return store.transaction(async (tx) => pub(await splitInTx(tx, userId, await loadRoutine(tx, userId, id), input.fromDate, input, now)));
}

async function cancelSerieInTx(tx, userId, r0, fromDate) {
  const serie = await trechos(tx, userId, r0);
  const r = trechoDe(serie, fromDate, r0);
  await cancelInTx(tx, userId, r, fromDate);
  for (const x of depoisDe(serie, r, fromDate)) await cancelInTx(tx, userId, x, x.startDate);
}

async function cancelInTx(tx, userId, r, fromDate) {
  requireDate(fromDate, 'fromDate');
  await ensureOccurrences(tx, userId, addDays(fromDate, -1));
  await tx.routines.update(r.id, { cancelledFrom: fromDate });
  const future = await tx.activities.findMany({ userId, routineId: r.id, occurrenceDate: { gte: fromDate } });
  for (const a of future) if (a.status === 'PENDING' && a.exceptionKind !== 'DETACHED') await removeActivityInTx(tx, a);
}

export async function cancelRoutine(store, userId, id, { fromDate }, now) {
  requireNow(now);
  requireDate(fromDate, 'fromDate');
  checkWithinTwoYears(fromDate, now.date, 'fromDate');
  return store.transaction(async (tx) => {
    const r = await loadRoutine(tx, userId, id);
    if (fromDate < now.date) throw invalid({ fromDate: 'Escolha hoje ou um dia futuro.' });
    await cancelSerieInTx(tx, userId, r, fromDate);
    return pub(await tx.routines.findOne({ id }));
  });
}

const isOccurrence = (a) => a.routineId && a.exceptionKind !== 'DETACHED';
const requireScope = (scope) => {
  if (!['this', 'future'].includes(scope)) throw invalid({ scope: 'Escolha se a mudança vale só para este dia ou para os próximos.' });
};

setUpdateHook(async (tx, userId, a, input, now) => {
  if (!isOccurrence(a)) return updateInTx(tx, userId, a, input, now);
  requireScope(input.scope);
  if (input.scope === 'this') {
    const saved = await updateInTx(tx, userId, a, input, now);
    return tx.activities.update(saved.id, { exceptionKind: 'CHANGED' });
  }
  const r = await loadRoutine(tx, userId, a.routineId);
  const next = await splitInTx(tx, userId, r, a.occurrenceDate, input, now, { editedId: a.id });
  await ensureOccurrences(tx, userId, a.occurrenceDate);
  return tx.activities.findOne({ userId, routineId: next.id, occurrenceDate: a.occurrenceDate })
    || tx.activities.findOne({ id: a.id });
});

setDeleteHook(async (tx, userId, a, scope) => {
  if (!isOccurrence(a)) return removeActivityInTx(tx, a);
  requireScope(scope);
  if (scope === 'this') return tx.activities.update(a.id, { exceptionKind: 'SKIPPED', version: a.version + 1 });
  const r = await loadRoutine(tx, userId, a.routineId);
  await cancelSerieInTx(tx, userId, r, a.occurrenceDate);
  // "Este" inclui o próprio dia escolhido, mesmo que ele já tenha um status registrado.
  const proprio = await tx.activities.findOne({ id: a.id });
  if (proprio) await removeActivityInTx(tx, proprio);
});

export { occupies };
