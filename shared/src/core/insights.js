import { addDays, weekday } from '../dates.js';
import { buildProgress } from '../progress.js';
import { computeStreak } from '../streak.js';
import { ensureOccurrencesIn } from './activities.js';
import { invalid } from './errors.js';
import { noteOf } from './dayNotes.js';
import './routines.js';
import { daySummaries } from './streakQuery.js';
import { checkWithinTwoYears, requireDate } from './validate.js';

// Leituras para a pessoa ver como a rotina está: mapa de constância, melhores horários,
// hábitos rumo ao automático (66 dias, em média, segundo Lally e colegas, 2009) e a revisão da semana.
export const HABIT_GOAL = 66;
const contada = (a) => a.date && a.startMinutes != null && a.exceptionKind !== 'SKIPPED';
const periodoDe = (m) => (m < 720 ? 'morning' : m < 1080 ? 'afternoon' : 'night');
const pct = (feitas, total) => (total ? Math.round((feitas / total) * 100) : null);

export async function getConsistency(store, userId, { today, weeks = 26 } = {}) {
  requireDate(today, 'today');
  const semanas = Number(weeks);
  if (!Number.isInteger(semanas) || semanas < 1 || semanas > 53) throw invalid({ weeks: 'Escolha de 1 a 53 semanas.' });
  return store.transaction(async (tx) => {
    await ensureOccurrencesIn(tx, userId, today);
    const resumo = await daySummaries(tx, userId, today);
    const streak = computeStreak(resumo, today);
    const porDia = new Map(resumo.map((d) => [d.date, d]));
    const escudos = new Set(streak.shielded);
    const inicio = addDays(today, -(semanas * 7 - 1));
    const days = Array.from({ length: semanas * 7 }, (_, i) => {
      const date = addDays(inicio, i);
      const d = porDia.get(date) || { total: 0, done: 0 };
      return { date, total: d.total, done: d.done, shielded: escudos.has(date) };
    });

    // Melhores horários: das 4 últimas semanas, só o que já passou.
    const recentes = (await tx.activities.findMany({ userId, date: { gte: addDays(today, -27), lt: today } })).filter(contada);
    const periods = {};
    for (const p of ['morning', 'afternoon', 'night']) {
      const doPeriodo = recentes.filter((a) => periodoDe(a.startMinutes) === p);
      periods[p] = pct(doPeriodo.filter((a) => a.status === 'DONE').length, doPeriodo.length);
    }

    // Hábitos: dias concluídos de cada repetição que ainda vale, até hoje.
    const rotinas = (await tx.routines.findMany({ userId })).filter((r) => r.startDate <= today && (!r.endDate || r.endDate >= today) && (!r.cancelledFrom || r.cancelledFrom > today));
    const vistas = new Set();
    const habits = [];
    for (const r of rotinas.sort((a, b) => a.startMinutes - b.startMinutes)) {
      const serie = r.seriesId ?? r.id;
      if (vistas.has(serie)) continue;
      vistas.add(serie);
      const ids = (await tx.routines.findMany({ userId })).filter((x) => (x.seriesId ?? x.id) === serie).map((x) => x.id);
      const feitas = (await tx.activities.findMany({ userId, routineId: { in: ids }, status: 'DONE', date: { lte: today } })).length;
      habits.push({ id: serie, name: r.name, doneDays: Math.min(feitas, HABIT_GOAL), goal: HABIT_GOAL, automatic: feitas >= HABIT_GOAL });
    }
    return { days, streak: { current: streak.current, best: streak.best, shields: streak.shields }, periods, habits };
  });
}

export async function getWeekReview(store, userId, { weekStart, today } = {}) {
  requireDate(weekStart, 'weekStart');
  requireDate(today, 'today');
  checkWithinTwoYears(weekStart, today, 'weekStart');
  if (weekday(weekStart) !== 1) throw invalid({ weekStart: 'A semana começa na segunda-feira.' });
  return store.transaction(async (tx) => {
    const fim = addDays(weekStart, 6);
    await ensureOccurrencesIn(tx, userId, fim > today ? fim : today);
    const activities = await tx.activities.findMany({ userId, date: { gte: weekStart, lte: fim } });
    const categories = await tx.categories.findMany({ userId });
    const { byDay, byCategory } = buildProgress({ activities, categories, weekStart, today, minutes: 1440 });

    const passados = activities.filter((a) => contada(a) && a.date <= today);
    const percent = pct(passados.filter((a) => a.status === 'DONE').length, passados.length);
    const comDados = byDay.filter((d) => d.percent != null);
    const weakestDay = comDados.length ? comDados.reduce((m, d) => (d.percent < m.percent ? d : m)) : null;
    const strongestDay = comDados.length ? comDados.reduce((m, d) => (d.percent > m.percent ? d : m)) : null;
    const behindGoals = byCategory.filter((c) => c.goalMinutes && c.actualMinutes < c.goalMinutes)
      .map((c) => ({ categoryId: c.id, label: c.label, missingMinutes: c.goalMinutes - c.actualMinutes }));

    const mudancas = (await tx.changes.findMany({ userId })).filter((c) => (c.fromDate >= weekStart && c.fromDate <= fim));
    const contagem = new Map();
    for (const c of mudancas) contagem.set(c.activityName, (contagem.get(c.activityName) || 0) + 1);
    const [maisMovida] = [...contagem.entries()].sort((a, b) => b[1] - a[1]);

    const periodos = {};
    for (const a of passados) {
      const p = periodoDe(a.startMinutes);
      periodos[p] ||= { feitas: 0, total: 0 };
      periodos[p].total += 1;
      if (a.status === 'DONE') periodos[p].feitas += 1;
    }
    const melhores = Object.entries(periodos).map(([p, v]) => [p, pct(v.feitas, v.total)]).sort((a, b) => b[1] - a[1]);
    const nota = await noteOf(tx, userId, fim);
    return {
      weekStart, byDay, percent, weakestDay, strongestDay, behindGoals,
      mostMoved: maisMovida ? { name: maisMovida[0], times: maisMovida[1] } : null,
      bestPeriod: melhores.length ? { period: melhores[0][0], percent: melhores[0][1] } : null,
      reflection: nota.weekReflection, reflectionDate: fim,
    };
  });
}
