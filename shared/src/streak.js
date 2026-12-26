// Ofensiva (seção 6 da especificação). days: [{ date, total, done }].
// Escudo: a cada 7 dias completos seguidos, ganha 1 (no máximo 2). Um dia que passou sem ser completo gasta um escudo
// em vez de zerar a ofensiva; ele não soma, mas também não quebra. Sem escudo, a ofensiva volta a zero.
// A ideia é "nunca falhe dois dias seguidos": perder um dia não desfaz o hábito, a inconsistência sim.
const fulfilled = (d) => d.total >= 1 && d.done === d.total;
export const SHIELD_EVERY = 7;
export const MAX_SHIELDS = 2;

export function computeStreak(days, today) {
  const list = days
    .filter((d) => d.total >= 1 && d.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  let run = 0;
  let best = 0;
  let shields = 0;
  let seguidos = 0;
  const shielded = [];
  for (const d of list) {
    if (fulfilled(d)) {
      run += 1;
      seguidos += 1;
      best = Math.max(best, run);
      if (seguidos % SHIELD_EVERY === 0 && shields < MAX_SHIELDS) shields += 1;
    } else if (d.date === today) {
      // Hoje ainda não acabou: não conta nem quebra.
    } else if (shields > 0) {
      shields -= 1;
      seguidos = 0;
      shielded.push(d.date);
    } else {
      run = 0;
      seguidos = 0;
    }
  }
  return { current: run, best, shields, shielded };
}
