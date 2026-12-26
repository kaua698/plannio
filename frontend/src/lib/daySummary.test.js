import { describe, expect, test } from 'vitest';
import { freeSlots, resumoDoDia } from './daySummary.js';

const a = (start, end, extra = {}) => ({ startMinutes: start, endMinutes: end, exceptionKind: 'NONE', ...extra });

describe('resumo do dia em Planejar', () => {
  test('horários livres dentro do seu dia, de 30 minutos ou mais, sem contar sobreposições duas vezes', () => {
    const acts = [a(390, 420), a(480, 720), a(700, 780), a(1170, 1200)];
    expect(freeSlots(acts, 360, 1380)).toEqual([
      { start: 360, end: 390 }, { start: 420, end: 480 }, { start: 780, end: 1170 }, { start: 1200, end: 1380 },
    ]);
    expect(freeSlots([a(370, 1370)], 360, 1380)).toEqual([]);
    expect(freeSlots([], 360, 1380)).toEqual([{ start: 360, end: 1380 }]);
  });

  test('ocupado, livre e divisão por categoria', () => {
    const cats = [{ id: 'f', name: 'Faculdade', color: 'AZUL' }, { id: 'p', name: 'Pessoal', color: 'BARRO' }];
    const acts = [a(480, 720, { categoryId: 'f' }), a(720, 780, { categoryId: 'p' }), a(1170, 1200, { categoryId: 'p' }), a(1300, 1330)];
    const r = resumoDoDia(acts, cats, 360, 1380);
    expect(r).toMatchObject({ ocupado: 360, livre: 660 });
    expect(r.categorias.map((c) => [c.nome, c.minutos])).toEqual([['Faculdade', 240], ['Pessoal', 90], ['Sem categoria', 30]]);
  });
});
