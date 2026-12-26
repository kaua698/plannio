// Contas do painel "Resumo do dia" em Planejar.
const conta = (a) => a.startMinutes != null && a.exceptionKind !== 'SKIPPED';

// Junta os horários ocupados (sem contar sobreposição duas vezes), dentro do período do seu dia.
function ocupados(acts, inicio, fim) {
  const blocos = acts.filter(conta)
    .map((a) => ({ start: Math.max(inicio, a.startMinutes), end: Math.min(fim, a.endMinutes) }))
    .filter((b) => b.end > b.start)
    .sort((x, y) => x.start - y.start);
  const juntos = [];
  for (const b of blocos) {
    const ultimo = juntos[juntos.length - 1];
    if (ultimo && b.start <= ultimo.end) ultimo.end = Math.max(ultimo.end, b.end);
    else juntos.push({ ...b });
  }
  return juntos;
}

// Intervalos livres de pelo menos `minimo` minutos entre o começo e o fim do seu dia.
export function freeSlots(acts, inicio, fim, minimo = 30) {
  const livres = [];
  let cursor = inicio;
  for (const b of ocupados(acts, inicio, fim)) {
    if (b.start - cursor >= minimo) livres.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (fim - cursor >= minimo) livres.push({ start: cursor, end: fim });
  return livres;
}

export function resumoDoDia(acts, categorias, inicio, fim) {
  const ocupado = ocupados(acts, inicio, fim).reduce((s, b) => s + (b.end - b.start), 0);
  const porCategoria = new Map();
  for (const a of acts.filter(conta)) {
    const c = categorias.find((x) => x.id === a.categoryId);
    const chave = c?.id ?? 'nenhuma';
    const atual = porCategoria.get(chave) || { id: c?.id ?? null, nome: c?.name ?? 'Sem categoria', cor: c?.color ?? null, minutos: 0 };
    atual.minutos += a.endMinutes - a.startMinutes;
    porCategoria.set(chave, atual);
  }
  const lista = [...porCategoria.values()].sort((x, y) => (x.id === null) - (y.id === null) || y.minutos - x.minutos);
  return { ocupado, livre: Math.max(0, fim - inicio - ocupado), categorias: lista };
}
