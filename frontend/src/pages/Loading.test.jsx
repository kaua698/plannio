import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import Plan from './Plan.jsx';
import Week from './Week.jsx';
import Repeats from './Repeats.jsx';
import Progress from './Progress.jsx';
import Settings from './Settings.jsx';

// A sessão responde na hora; o resto nunca chega, que é o momento do carregamento.
// Em "progresso" o resumo chega e só o histórico fica esperando.
let pendentes = () => true;
const PROGRESSO = { streak: { current: 0, best: 0 }, counts: { done: 0, planned: 1 }, byDay: [], byCategory: [], previousActualMinutes: 0 };
vi.mock('../services/api.js', async (original) => ({
  ...(await original()),
  api: (path) => {
    const ana = { id: 'u', name: 'Ana', email: 'a@x.com', planningStart: 360, planningEnd: 1380, theme: null };
    if (path === '/me') return Promise.resolve(ana);
    if (path === '/auth/session') return Promise.resolve({ user: ana });
    if (!pendentes(path) && path === '/consistency') return Promise.resolve({ days: [], streak: { current: 0, best: 0, shields: 0 }, periods: {}, habits: [] });
    if (!pendentes(path)) return Promise.resolve(path === '/progress' ? PROGRESSO : []);
    return new Promise(() => {});
  },
}));

const abre = (ui) => render(<MemoryRouter><AuthProvider><ThemeProvider><Pronto>{ui}</Pronto></ThemeProvider></AuthProvider></MemoryRouter>);
// As telas só aparecem com a sessão carregada, como no aplicativo.
function Pronto({ children }) { return useAuth().user ? children : null; }
const VAZIOS = [/Nenhum horário neste dia/, /Nenhuma atividade nesta semana/, /Nenhuma ação se repete ainda/, /Nada guardado/,
  /Nada planejado nesta semana/, /Nenhuma alteração registrada/];
const semVazio = () => { for (const v of VAZIOS) expect(screen.queryByText(v)).not.toBeInTheDocument(); };

describe('enquanto carrega, cada tela mostra o esqueleto e não diz que está vazia', () => {
  test.each([
    ['Planejar', <Plan />, 'Carregando o dia'],
    ['Semana', <Week />, 'Carregando a semana'],
    ['Repetições', <Repeats />, 'Carregando as repetições'],
    ['Progresso', <Progress />, 'Carregando o progresso'],
    ['Configurações', <Settings />, 'Carregando as categorias'],
  ])('%s', async (_, ui, texto) => {
    pendentes = () => true;
    abre(ui);
    const status = await screen.findByRole('status', { name: texto });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.querySelectorAll('.skel').length).toBeGreaterThan(0);
    semVazio();
  });

  test('histórico de alterações também espera antes de dizer que não há registros', async () => {
    pendentes = (path) => path === '/history';
    abre(<Progress />);
    expect(await screen.findByRole('status', { name: 'Carregando o histórico' })).toBeInTheDocument();
    semVazio();
  });
});
