import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../services/api.js';

let user;
const abre = () => render(<MemoryRouter initialEntries={['/configuracoes']}><App /></MemoryRouter>);

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 4, 14, 20));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
});

describe('tela Configurações', () => {
  test('é uma coluna só, na ordem perfil, seu dia, categorias, aparência e excluir conta', async () => {
    abre();
    const main = await screen.findByRole('main');
    await within(main).findByRole('region', { name: 'Perfil' });
    const secoes = within(main).getAllByRole('region').map((s) => s.getAttribute('aria-label'));
    expect(secoes).toEqual(['Perfil', 'Seu dia', 'Categorias e metas', 'Aparência', 'Excluir conta']);
    const perfil = within(main).getByRole('region', { name: 'Perfil' });
    expect(perfil).toHaveTextContent('Ana');
    expect(perfil).toHaveTextContent('ana@x.com');
  });

  test('sair fica no menu lateral, não dentro da página', async () => {
    abre();
    const main = await screen.findByRole('main');
    await within(main).findByRole('region', { name: 'Perfil' });
    expect(within(main).queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument();
    const lateral = screen.getByRole('complementary');
    expect(within(lateral).getByText('Ana')).toBeInTheDocument();
    await user.click(within(lateral).getByRole('button', { name: 'Sair' }));
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  test('editar o nome salva e atualiza o perfil e o menu lateral', async () => {
    abre();
    const perfil = await screen.findByRole('region', { name: 'Perfil' });
    await user.click(within(perfil).getByRole('button', { name: 'Editar nome' }));
    const campo = within(perfil).getByLabelText('Nome');
    expect(campo).toHaveValue('Ana');
    await user.clear(campo);
    await user.type(campo, 'Ana Souza');
    await user.click(within(perfil).getByRole('button', { name: 'Salvar' }));
    expect(await within(perfil).findByText('Ana Souza')).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('Ana Souza')).toBeInTheDocument();
    await vi.waitFor(async () => expect((await api('/me')).name).toBe('Ana Souza'));
  });

  test('nome vazio não salva e mostra o motivo', async () => {
    abre();
    const perfil = await screen.findByRole('region', { name: 'Perfil' });
    await user.click(within(perfil).getByRole('button', { name: 'Editar nome' }));
    await user.clear(within(perfil).getByLabelText('Nome'));
    await user.click(within(perfil).getByRole('button', { name: 'Salvar' }));
    expect(await within(perfil).findByRole('alert')).toBeInTheDocument();
    expect((await api('/me')).name).toBe('Ana');
  });
});
