import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import ActivityDialog from './ActivityDialog.jsx';
import CloseDayDialog from './CloseDayDialog.jsx';

// Leituras respondem na hora; escritas ficam "pendentes" (nunca respondem) ou "falham", conforme o caso.
let modo = 'pendente';
const ativ = () => ({
  id: 'a1', name: 'Treino', date: '2026-11-17', startMinutes: 360, endMinutes: 420, status: 'PENDING', isFixed: false,
  category: null, description: null, priority: null, routineId: null, actualStart: null, actualEnd: null,
  steps: [{ id: 's1', text: 'Aquecer', done: false }],
});
vi.mock('../services/api.js', async (original) => {
  const real = await original();
  return {
    ...real,
    api: (path, { method = 'GET' } = {}) => {
      if (method === 'GET') return Promise.resolve(path === '/activities' ? [ativ()] : ativ());
      if (modo === 'pendente') return new Promise(() => {});
      return Promise.reject(new real.ApiError(500, { message: 'Falhou ao salvar.' }));
    },
  };
});

const now = { date: '2026-11-17', minutes: 1300 };
let user;
beforeEach(() => { user = userEvent.setup(); });
const abre = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('atualização otimista', () => {
  test('marcar uma etapa aparece na hora, antes do servidor responder', async () => {
    modo = 'pendente';
    abre(<ActivityDialog activity={ativ()} now={now} onClose={() => {}} onChanged={() => {}} />);
    const etapa = within(await screen.findByRole('region', { name: 'Etapas' })).getByRole('checkbox', { name: 'Aquecer' });
    await user.click(etapa);
    expect(etapa).toBeChecked();
    expect(screen.getByText('1 de 1')).toBeInTheDocument();
  });

  test('se o servidor recusar a etapa, ela volta e o motivo aparece', async () => {
    modo = 'falha';
    abre(<ActivityDialog activity={ativ()} now={now} onClose={() => {}} onChanged={() => {}} />);
    const etapa = within(await screen.findByRole('region', { name: 'Etapas' })).getByRole('checkbox', { name: 'Aquecer' });
    await user.click(etapa);
    expect(await screen.findByRole('alert')).toHaveTextContent('Falhou ao salvar.');
    expect(etapa).not.toBeChecked();
  });

  test('fechar o dia: marcar como concluída tira da lista na hora', async () => {
    modo = 'pendente';
    abre(<CloseDayDialog date="2026-11-17" now={now} onClose={() => {}} onChanged={() => {}} />);
    const sel = await screen.findByLabelText('Status de Treino');
    await user.selectOptions(sel, 'DONE');
    expect(screen.queryByLabelText('Status de Treino')).not.toBeInTheDocument();
  });

  test('fechar o dia: se falhar, a atividade volta para a lista com o erro', async () => {
    modo = 'falha';
    abre(<CloseDayDialog date="2026-11-17" now={now} onClose={() => {}} onChanged={() => {}} />);
    await user.selectOptions(await screen.findByLabelText('Status de Treino'), 'DONE');
    expect(await screen.findByRole('alert')).toHaveTextContent('Falhou ao salvar.');
    expect(await screen.findByLabelText('Status de Treino')).toHaveValue('PENDING');
  });
});
