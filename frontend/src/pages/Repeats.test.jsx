import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../services/api.js';

const HOJE = '2026-11-12';
const now = { date: HOJE, minutes: 600 };
let user;
const abre = () => render(<MemoryRouter initialEntries={['/repeticoes']}><App /></MemoryRouter>);
const repeticao = (extra = {}) => api('/routines', { method: 'POST', body: {
  name: 'Porto digital', startMinutes: 750, endMinutes: 780, frequency: 'SPECIFIC_DAYS', weekdays: [1, 3, 4], startDate: HOJE, now, ...extra,
} });
const dias = async (from = HOJE, to = '2026-11-22') => (await api('/activities', { query: { from, to, nowDate: HOJE } })).map((a) => a.date);

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 12, 10, 0));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
});

describe('tela Repetições', () => {
  test('repetição excluída desde o primeiro dia some da lista, mesmo começando no futuro', async () => {
    await repeticao({ startDate: '2026-11-16' });
    const [primeira] = await api('/activities', { query: { from: '2026-11-16', to: '2026-11-16', nowDate: HOJE } });
    await api(`/activities/${primeira.id}`, { method: 'DELETE', body: { scope: 'future', now } });
    await repeticao({ name: 'Acordar', startMinutes: 240, endMinutes: 245, frequency: 'DAILY', weekdays: [] });
    abre();
    expect(await screen.findByRole('article', { name: 'Acordar' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Porto digital' })).not.toBeInTheDocument();
  });

  test('editar tem Excluir repetição, que pede confirmação e tira de hoje em diante', async () => {
    await repeticao();
    abre();
    const card = await screen.findByRole('article', { name: 'Porto digital' });
    await user.click(within(card).getByRole('button', { name: 'Editar' }));
    const dlg = await screen.findByRole('dialog', { name: 'Editar repetição' });
    await user.click(within(dlg).getByRole('button', { name: 'Excluir repetição' }));
    expect(within(dlg).getByText(/Excluir Porto digital\?/)).toBeInTheDocument();
    expect(await dias()).not.toEqual([]);
    await user.click(within(dlg).getByRole('button', { name: 'Sim, excluir' }));
    await vi.waitFor(() => expect(screen.queryByRole('article', { name: 'Porto digital' })).not.toBeInTheDocument());
    expect(await dias()).toEqual([]);
  });

  test('cancelar a confirmação mantém a repetição', async () => {
    await repeticao();
    abre();
    await user.click(within(await screen.findByRole('article', { name: 'Porto digital' })).getByRole('button', { name: 'Editar' }));
    const dlg = await screen.findByRole('dialog', { name: 'Editar repetição' });
    await user.click(within(dlg).getByRole('button', { name: 'Excluir repetição' }));
    await user.click(within(dlg).getByRole('button', { name: 'Não excluir' }));
    expect(within(dlg).queryByText(/Excluir Porto digital\?/)).not.toBeInTheDocument();
    expect(await dias()).not.toEqual([]);
  });
});

describe('Repetições por período e sequências', () => {
  test('agrupa em manhã, tarde e noite', async () => {
    await repeticao();
    await repeticao({ name: 'Acordar', startMinutes: 390, endMinutes: 420, frequency: 'DAILY', weekdays: [] });
    await repeticao({ name: 'Jantar', startMinutes: 1170, endMinutes: 1200, frequency: 'DAILY', weekdays: [] });
    abre();
    const manha = await screen.findByRole('region', { name: 'Manhã' });
    expect(within(manha).getByRole('article', { name: 'Acordar' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Tarde' })).getByRole('article', { name: 'Porto digital' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Noite' })).getByRole('article', { name: 'Jantar' })).toBeInTheDocument();
  });

  test('cria uma sequência presa a uma repetição, mostra e exclui', async () => {
    await repeticao({ name: 'Almoço', startMinutes: 720, endMinutes: 780, frequency: 'DAILY', weekdays: [] });
    abre();
    const seq = await screen.findByRole('region', { name: 'Sequências' });
    await user.selectOptions(await within(seq).findByLabelText('Quando acabar'), 'Almoço');
    await user.type(within(seq).getByLabelText('Então eu vou'), '20 min de flashcards');
    await user.click(within(seq).getByRole('button', { name: 'Criar sequência' }));
    const item = await within(seq).findByRole('listitem', { name: 'Depois de Almoço: 20 min de flashcards' });
    expect(item).toBeInTheDocument();
    await user.click(within(item).getByRole('button', { name: 'Excluir' }));
    await vi.waitFor(async () => expect(await api('/chains', { query: { today: HOJE } })).toEqual([]));
  });
});
