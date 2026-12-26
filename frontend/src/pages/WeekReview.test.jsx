import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../services/api.js';

const HOJE = '2026-11-08';
const antes = { date: '2026-11-01', minutes: 0 };
let user;
const abre = () => render(<MemoryRouter initialEntries={['/revisao-semana']}><App /></MemoryRouter>);

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 8, 18, 0));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
  const leitura = await api('/categories', { method: 'POST', body: { name: 'Leitura', color: 'OCRE', weeklyGoalMinutes: 360 } });
  const cria = (name, date, s, e, extra = {}) => api('/activities', { method: 'POST', body: { name, date, startMinutes: s, endMinutes: e, now: antes, ...extra } });
  const a = await cria('Ler', '2026-11-02', 480, 540, { categoryId: leitura.id });
  await api(`/activities/${a.id}/status`, { method: 'POST', body: { status: 'DONE' } });
  const b = await cria('Inglês', '2026-11-03', 930, 990);
  await api(`/activities/${b.id}/status`, { method: 'POST', body: { status: 'NOT_DONE' } });
});

describe('revisão da semana', () => {
  test('mostra o percentual, o que deu certo, o que travou e sugere ajustes', async () => {
    abre();
    expect(await screen.findByRole('heading', { name: 'Você cumpriu 50% da semana' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Seg 100%, Ter 0%/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'O que deu certo' })).toHaveTextContent('Segunda');
    const travou = screen.getByRole('region', { name: 'O que travou' });
    expect(travou).toHaveTextContent('Terça');
    expect(travou).toHaveTextContent('Leitura ficou 5h atrás da meta');
    const ajustes = screen.getByRole('region', { name: 'Ajustes para a próxima semana' });
    expect(within(ajustes).getByRole('button', { name: 'Planejar um bloco de Leitura' })).toBeInTheDocument();
  });

  test('a reflexão da semana é salva no domingo', async () => {
    abre();
    const campo = await screen.findByLabelText('Uma coisa para mudar na próxima semana');
    await user.type(campo, 'Nada difícil depois das 18h.');
    await user.click(screen.getByRole('button', { name: 'Salvar reflexão' }));
    expect(await screen.findByText('Reflexão salva.')).toBeInTheDocument();
    expect((await api('/days/2026-11-08/note')).weekReflection).toBe('Nada difícil depois das 18h.');
  });
});
