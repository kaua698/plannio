import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../services/api.js';
import { DEMO_KEY, resetDemo } from '../services/demo/router.js';

const HOJE = '2026-11-04';
const AMANHA = '2026-11-05';
const now = { date: HOJE, minutes: 600 };
let user;

const abre = () => render(<MemoryRouter initialEntries={['/planejar']}><App /></MemoryRouter>);
const cria = (name, date, s, e, extra = {}) => api('/activities', { method: 'POST', body: { name, date, startMinutes: s, endMinutes: e, now, ...extra } });
const dia = (date = AMANHA) => api('/activities', { query: { from: date, to: date, nowDate: HOJE } });
const form = () => screen.getByRole('form', { name: 'O que vai fazer?' });
const hora = (label, value) => fireEvent.change(within(form()).getByLabelText(label), { target: { value } });
const novo = async (inicio = '06:00', termino = '06:30') => {
  await user.click(await screen.findByRole('button', { name: 'Adicionar horário' }));
  hora('Início', inicio);
  hora('Término', termino);
};

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 10, 4, 10, 0));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await api('/auth/register', { method: 'POST', body: { name: 'Ana', email: 'ana@x.com', password: 'Senha-forte-8' } });
});

describe('tela Planejar', () => {
  test('sem atividades, não mostra horários nem grade', async () => {
    abre();
    const dia1 = await screen.findByRole('region', { name: 'Dia escolhido' });
    expect(await within(dia1).findByText('Nenhum horário neste dia')).toBeInTheDocument();
    expect(dia1.textContent).not.toMatch(/\d{2}:\d{2}|\d{2}h/);
    expect(screen.queryByRole('button', { name: /O que vai fazer\? às/ })).not.toBeInTheDocument();
    expect(dia1.querySelector('li')).toBeNull();
  });

  test('o formulário começa sem horário definido e exige início e término', async () => {
    abre();
    await user.click(await screen.findByRole('button', { name: 'Adicionar horário' }));
    expect(within(form()).getByLabelText('Início')).toHaveValue('');
    expect(within(form()).getByLabelText('Término')).toHaveValue('');
    await user.type(within(form()).getByLabelText('Nome'), 'Ler');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    expect(await within(form()).findByText('Informe o início.')).toBeInTheDocument();
    expect(within(form()).getByText('Informe o término.')).toBeInTheDocument();
    expect(await dia()).toEqual([]);
  });

  test('depois de adicionar, mostra só o que foi cadastrado, em qualquer horário', async () => {
    abre();
    await novo('05:15', '05:45');
    await user.type(within(form()).getByLabelText('Nome'), 'Correr cedo');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    const dia1 = screen.getByRole('region', { name: 'Dia escolhido' });
    expect(await within(dia1).findByRole('button', { name: /Correr cedo/ })).toBeInTheDocument();
    expect(within(dia1).getAllByRole('listitem')).toHaveLength(1);
    expect(dia1.textContent.match(/\d{2}:\d{2}/g)).toEqual(['05:15', '05:45']);
  });

  test('atividade antiga sem data aparece em Planejar e ganha dia e horário', async () => {
    const { id } = await cria('Comprar caderno', AMANHA, 600, 645);
    const salvo = JSON.parse(localStorage.getItem(DEMO_KEY));
    Object.assign(salvo.snapshot.activities.find((a) => a.id === id), { date: null, startMinutes: null, endMinutes: null, estimatedMinutes: 45 });
    localStorage.setItem(DEMO_KEY, JSON.stringify(salvo));
    resetDemo({ keepStorage: true });
    abre();
    const lista = await screen.findByRole('region', { name: 'Atividades sem data' });
    await user.click(within(lista).getByRole('button', { name: /Comprar caderno/ }));
    hora('Início', '08:00');
    hora('Término', '08:45');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    const dia1 = screen.getByRole('region', { name: 'Dia escolhido' });
    expect(await within(dia1).findByRole('button', { name: /Comprar caderno/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Atividades sem data' })).not.toBeInTheDocument();
    expect((await dia())[0]).toMatchObject({ id, startMinutes: 480, endMinutes: 525 });
  });

  test('o formulário respeita os limites de tamanho e de etapas', async () => {
    const item = { name: 'Ler', date: AMANHA, startMinutes: 600, endMinutes: 630, steps: Array.from({ length: 30 }, (_, i) => ({ text: `Etapa ${i}` })) };
    render(<MemoryRouter initialEntries={[{ pathname: '/planejar', state: { date: AMANHA, item } }]}><App /></MemoryRouter>);
    const f = await screen.findByRole('form', { name: 'O que vai fazer?' });
    expect(within(f).getByLabelText('Nome')).toHaveAttribute('maxlength', '120');
    expect(within(f).getByLabelText('Nova etapa')).toBeDisabled();
    expect(within(f).getByRole('button', { name: 'Adicionar' })).toBeDisabled();
    expect(within(f).getByText('Limite de 30 etapas.')).toBeInTheDocument();
  });

  test('abre no dia seguinte a hoje e navega entre semanas', async () => {
    abre();
    expect(await screen.findByRole('heading', { name: 'Quinta, 5 de novembro' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(screen.getByRole('button', { name: /Seg 9/ })).toBeInTheDocument();
  });

  test('erros aparecem junto ao campo, sem apagar o digitado (E6)', async () => {
    abre();
    await novo();
    hora('Término', '05:00');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    expect(await within(form()).findByText('Informe o nome da atividade.')).toBeInTheDocument();
    expect(within(form()).getByText('O término precisa ser depois do início.')).toBeInTheDocument();
    expect(within(form()).getByLabelText('Término')).toHaveValue('05:00');
  });

  test('sobreposição mostra o aviso e permite manter', async () => {
    await cria('Acordar', AMANHA, 390, 420);
    abre();
    await novo();
    await user.type(within(form()).getByLabelText('Nome'), 'Meditar');
    hora('Início', '06:45');
    hora('Término', '07:15');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    const aviso = await within(form()).findByRole('alert');
    expect(aviso).toHaveTextContent('Acordar (06:30 às 07:00)');
    expect(aviso).toHaveTextContent('5 de novembro');
    expect(within(form()).queryByRole('button', { name: 'Salvar no dia' })).not.toBeInTheDocument();
    await user.click(within(form()).getByRole('button', { name: 'Salvar mesmo assim' }));
    await vi.waitFor(async () => expect((await dia()).map((a) => a.name)).toContain('Meditar'));
  });

  test('mudar o horário depois do aviso de sobreposição volta ao salvar normal', async () => {
    await cria('Acordar', AMANHA, 390, 420);
    abre();
    await novo();
    await user.type(within(form()).getByLabelText('Nome'), 'Meditar');
    hora('Início', '06:45');
    hora('Término', '07:15');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    expect(await within(form()).findByRole('button', { name: 'Salvar mesmo assim' })).toBeInTheDocument();
    hora('Início', '07:00');
    hora('Término', '07:30');
    expect(within(form()).queryByRole('alert')).not.toBeInTheDocument();
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await vi.waitFor(async () => expect((await dia()).map((a) => a.name)).toEqual(['Acordar', 'Meditar']));
  });

  test('“Dias úteis” cria uma repetição, e “Escolher dias” envia os dias marcados', async () => {
    abre();
    await novo();
    await user.type(within(form()).getByLabelText('Nome'), 'Acordar');
    await user.click(within(form()).getByRole('radio', { name: 'Dias úteis' }));
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await vi.waitFor(async () => expect((await api('/routines')).map((r) => r.frequency)).toEqual(['WEEKDAYS']));

    await novo('06:30', '07:00');
    await user.type(within(form()).getByLabelText('Nome'), 'Correr');
    await user.click(within(form()).getByRole('radio', { name: 'Escolher dias' }));
    await user.click(within(form()).getByRole('checkbox', { name: 'Seg' }));
    await user.click(within(form()).getByRole('checkbox', { name: 'Qua' }));
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await vi.waitFor(async () => expect((await api('/routines')).find((r) => r.name === 'Correr')).toMatchObject({ frequency: 'SPECIFIC_DAYS', weekdays: [1, 3] }));
  });

  test('uma atividade avulsa vira a primeira ocorrência ao escolher repetir, sem duplicar o dia', async () => {
    await cria('Estudar', AMANHA, 840, 930);
    abre();
    await user.click(await screen.findByRole('button', { name: /Estudar/ }));
    await user.click(within(form()).getByRole('radio', { name: 'Todos os dias' }));
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await vi.waitFor(async () => expect(await api('/routines')).toHaveLength(1));
    expect((await dia()).filter((a) => a.name === 'Estudar')).toHaveLength(1);
  });

  test('em uma ocorrência, mudar o nome pergunta o escopo; mudar a regra não pergunta', async () => {
    await api('/routines', { method: 'POST', body: { name: 'Ler', startMinutes: 1200, endMinutes: 1230, frequency: 'DAILY', startDate: HOJE, now } });
    abre();
    await user.click(await screen.findByRole('button', { name: /Ler/ }));
    const nome = within(form()).getByLabelText('Nome');
    await user.clear(nome);
    await user.type(nome, 'Ler um capítulo');
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await user.click(await screen.findByRole('button', { name: 'Só este dia' }));
    await vi.waitFor(async () => expect((await dia()).map((a) => a.name)).toEqual(['Ler um capítulo']));
    expect((await dia('2026-11-06')).map((a) => a.name)).toEqual(['Ler']);

    await user.click(screen.getByRole('button', { name: /Ler um capítulo/ }));
    await user.click(within(form()).getByRole('radio', { name: 'Dias úteis' }));
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    expect(screen.queryByRole('button', { name: 'Só este dia' })).not.toBeInTheDocument();
    await vi.waitFor(async () => expect((await api('/routines')).map((r) => r.frequency)).toContain('WEEKDAYS'));
  });

  test('“Mais opções” começa recolhida, com prioridade e descrição', async () => {
    abre();
    await novo();
    expect(within(form()).getByLabelText('Prioridade')).not.toBeVisible();
    await user.click(within(form()).getByText('Mais opções'));
    expect(within(form()).getByLabelText('Prioridade')).toBeVisible();
    expect(within(form()).getByLabelText('Descrição')).toBeVisible();
  });

  test('copiar de outro dia informa o que foi copiado e o que ficou de fora', async () => {
    await cria('Acordar', HOJE, 390, 420);
    await cria('Estudar', HOJE, 840, 930);
    await cria('Médico', AMANHA, 840, 900);
    abre();
    await user.click(await screen.findByRole('button', { name: 'Copiar de outro dia' }));
    fireEvent.change(screen.getByLabelText('Copiar as atividades de'), { target: { value: HOJE } });
    await user.click(screen.getByRole('button', { name: 'Copiar' }));
    expect(await screen.findByText('1 copiada. 1 ficou de fora porque o horário já estava ocupado.')).toBeInTheDocument();
  });
});

describe('atividade trazida de outra tela', () => {
  const trazer = (item) => render(<MemoryRouter initialEntries={[{ pathname: '/planejar', state: { date: item.date, item } }]}><App /></MemoryRouter>);

  test('trocar o dia mantém o formulário aberto e muda a data ao salvar', async () => {
    const a = await cria('Médico', HOJE, 900, 960);
    trazer(a);
    await screen.findByRole('form', { name: 'O que vai fazer?' });
    await user.click(screen.getByRole('button', { name: /^Qui/ }));
    await user.click(within(form()).getByRole('button', { name: 'Salvar no dia' }));
    await vi.waitFor(async () => expect((await dia()).map((x) => x.name)).toContain('Médico'));
    expect((await dia(HOJE)).map((x) => x.name)).not.toContain('Médico');
  });

  test('ocorrência de uma repetição abre com a regra dela', async () => {
    await api('/routines', { method: 'POST', body: { name: 'Treino', startMinutes: 900, endMinutes: 960, frequency: 'DAILY', startDate: HOJE, now } });
    trazer((await dia(HOJE))[0]);
    await screen.findByRole('form', { name: 'O que vai fazer?' });
    expect(within(form()).getByRole('radio', { name: /Todos os dias/ })).toBeChecked();
  });
});
