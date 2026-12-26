import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../services/api.js';

let user;
const abre = () => render(<MemoryRouter initialEntries={['/estudos']}><App /></MemoryRouter>);

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 4, 14, 20));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
});

describe('tela Estudos', () => {
  test('cria a matéria, registra o assunto e mostra as revisões marcadas nos próximos dias', async () => {
    abre();
    const materias = await screen.findByRole('region', { name: 'Matérias' });
    await user.type(within(materias).getByLabelText('Nova matéria'), 'Física');
    await user.click(within(materias).getByRole('button', { name: 'Adicionar' }));
    expect(await within(materias).findByText('Física')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '+ Registrar o que estudei' }));
    const form = screen.getByRole('form', { name: 'Registrar o que estudei' });
    await user.type(within(form).getByLabelText('Assunto'), 'Leis de Newton');
    await user.click(within(form).getByRole('button', { name: 'Salvar' }));
    const proximos = await screen.findByRole('region', { name: 'Próximos dias' });
    expect(await within(proximos).findByRole('img', { name: /Qui: 1 revisão/ })).toBeInTheDocument();
    expect(within(materias).getByText('1 assunto')).toBeInTheDocument();
  });

  test('revisão vencida aparece hoje; acertei tira da lista e errei marca para amanhã', async () => {
    const m = await api('/subjects', { method: 'POST', body: { name: 'Cálculo' } });
    await api('/topics', { method: 'POST', body: { subjectId: m.id, name: 'Derivadas', studiedOn: '2026-11-03' } });
    await api('/topics', { method: 'POST', body: { subjectId: m.id, name: 'Integrais', studiedOn: '2026-11-03' } });
    abre();
    const hoje = await screen.findByRole('region', { name: 'Revisões de hoje' });
    const derivadas = await within(hoje).findByRole('listitem', { name: 'Derivadas' });
    await user.click(within(derivadas).getByRole('button', { name: 'Acertei' }));
    await user.click(within(within(hoje).getByRole('listitem', { name: 'Integrais' })).getByRole('button', { name: 'Errei bastante' }));
    expect(await within(hoje).findByText(/Nada para revisar hoje/)).toBeInTheDocument();
    const amanha = (await api('/studies', { query: { today: '2026-11-05' } })).due.map((r) => r.topic);
    expect(amanha).toEqual(['Integrais']);
  });

  test('define o horário de estudo: vira uma repetição de Estudos nos dias escolhidos', async () => {
    abre();
    const quadro = await screen.findByRole('region', { name: 'Seu horário de estudo' });
    await user.type(within(quadro).getByLabelText('Início'), '19:00');
    await user.type(within(quadro).getByLabelText('Término'), '20:30');
    await user.click(within(quadro).getByRole('checkbox', { name: 'Seg' }));
    await user.click(within(quadro).getByRole('checkbox', { name: 'Qua' }));
    await user.click(within(quadro).getByRole('button', { name: 'Salvar horário de estudo' }));
    expect(await within(quadro).findByText('19:00 às 20:30')).toBeInTheDocument();
    const [r] = await api('/routines');
    expect(r).toMatchObject({ name: 'Hora de estudo', startMinutes: 1140, endMinutes: 1230, frequency: 'SPECIFIC_DAYS', weekdays: [1, 3] });
    const estudos = (await api('/categories')).find((c) => c.name === 'Estudos');
    expect(r.categoryId).toBe(estudos.id);
  });

  test('sem dias escolhidos, explica o que falta', async () => {
    abre();
    const quadro = await screen.findByRole('region', { name: 'Seu horário de estudo' });
    await user.type(within(quadro).getByLabelText('Início'), '19:00');
    await user.type(within(quadro).getByLabelText('Término'), '20:00');
    await user.click(within(quadro).getByRole('button', { name: 'Salvar horário de estudo' }));
    expect(await within(quadro).findByRole('alert')).toHaveTextContent('Escolha pelo menos um dia.');
  });
});

