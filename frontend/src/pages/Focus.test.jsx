import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../services/api.js';
import Focus from './Focus.jsx';

let user;
let id;
const HOJE = '2026-11-04';

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 4, 14, 0));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
  id = (await api('/activities', { method: 'POST', body: {
    name: 'Hora de estudar', date: HOJE, startMinutes: 840, endMinutes: 930, steps: ['Revisar', 'Exercícios'], now: { date: HOJE, minutes: 800 },
  } })).id;
});
afterEach(() => vi.useRealTimers());

const abre = (rota = `/foco/${id}`) => render(
  <MemoryRouter initialEntries={[rota]}>
    <Routes><Route path="/foco" element={<Focus />} /><Route path="/foco/:id" element={<Focus />} /><Route path="/hoje" element={<p>tela hoje</p>} /></Routes>
  </MemoryRouter>,
);

describe('modo foco', () => {
  test('conta o tempo, e ao terminar grava início e término reais com o status escolhido', async () => {
    abre();
    expect(await screen.findByRole('heading', { name: 'Hora de estudar' })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('25:00');
    await user.click(screen.getByRole('button', { name: 'Começar' }));
    await act(async () => { vi.advanceTimersByTime(20 * 60 * 1000); });
    expect(screen.getByRole('timer')).toHaveTextContent('05:00');
    await user.click(screen.getByRole('button', { name: 'Terminar agora' }));
    await user.click(await screen.findByRole('button', { name: 'Concluída' }));
    expect(await screen.findByText('tela hoje')).toBeInTheDocument();
    expect(await api(`/activities/${id}`)).toMatchObject({ status: 'DONE', actualStart: 840, actualEnd: 860 });
  });

  test('"até o fim" usa o tempo que falta da atividade, e pausar para o relógio', async () => {
    abre();
    await screen.findByRole('heading', { name: 'Hora de estudar' });
    await user.click(screen.getByRole('button', { name: 'Até o fim' }));
    expect(screen.getByRole('timer')).toHaveTextContent('90:00');
    await user.click(screen.getByRole('button', { name: 'Começar' }));
    await act(async () => { vi.advanceTimersByTime(60 * 1000); });
    await user.click(screen.getByRole('button', { name: 'Pausar' }));
    await act(async () => { vi.advanceTimersByTime(5 * 60 * 1000); });
    expect(screen.getByRole('timer')).toHaveTextContent('89:00');
  });

  test('marca as etapas sem sair do foco', async () => {
    abre();
    const etapa = await screen.findByRole('checkbox', { name: 'Revisar' });
    await user.click(etapa);
    expect(etapa).toBeChecked();
    await vi.waitFor(async () => expect((await api(`/activities/${id}`)).steps[0].done).toBe(true));
  });

  test('aberto pelo menu, sem atividade escolhida, já vem com a atividade de agora', async () => {
    await api('/activities', { method: 'POST', body: { name: 'Jantar', date: HOJE, startMinutes: 1170, endMinutes: 1200, now: { date: HOJE, minutes: 800 } } });
    abre('/foco');
    expect(await screen.findByRole('heading', { name: 'Hora de estudar' })).toBeInTheDocument();
    expect(screen.getByLabelText('Atividade')).toHaveValue(id);
  });
});
