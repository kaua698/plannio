import { afterEach, describe, expect, test, vi } from 'vitest';

const carrega = async () => {
  vi.stubEnv('VITE_API_MODE', 'http');
  vi.resetModules();
  return import('./api.js');
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('servidor fora do ar', () => {
  test.each([502, 503, 504])('resposta %i sem detalhes diz que o servidor não respondeu', async (status) => {
    vi.stubGlobal('fetch', async () => new Response('', { status }));
    const { api } = await carrega();
    await expect(api('/auth/register', { method: 'POST', body: {} })).rejects.toMatchObject({
      status,
      message: 'O servidor não está respondendo. Tente de novo em instantes.',
    });
  });

  test('quando o servidor explica o erro, a explicação dele é mantida', async () => {
    const error = { code: 'SERVICE_UNAVAILABLE', message: 'O banco de dados está indisponível.' };
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error }), { status: 503 }));
    const { api } = await carrega();
    await expect(api('/me')).rejects.toMatchObject({ status: 503, message: error.message });
  });
});

describe('requisições repetidas e tempo limite', () => {
  const resposta = (dados) => new Response(JSON.stringify(dados), { status: 200, headers: { 'Content-Type': 'application/json' } });

  test('duas leituras iguais ao mesmo tempo viram uma requisição só', async () => {
    const fetch = vi.fn(async () => resposta([1, 2]));
    vi.stubGlobal('fetch', fetch);
    const { api } = await carrega();
    const [a, b] = await Promise.all([api('/streak'), api('/streak')]);
    expect(a).toEqual([1, 2]);
    expect(b).toEqual([1, 2]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('categorias e repetições são reaproveitadas até alguma alteração', async () => {
    const fetch = vi.fn(async (url, init) => resposta(init?.method === 'POST' ? {} : ['c']));
    vi.stubGlobal('fetch', fetch);
    const { api } = await carrega();
    await api('/categories');
    await api('/categories');
    await api('/routines');
    await api('/routines');
    expect(fetch).toHaveBeenCalledTimes(2);
    await api('/categories', { method: 'POST', body: { name: 'x' } });
    await api('/categories');
    await api('/routines');
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  test('o que muda com o tempo (atividades) é sempre buscado de novo', async () => {
    const fetch = vi.fn(async () => resposta([]));
    vi.stubGlobal('fetch', fetch);
    const { api } = await carrega();
    await api('/activities', { query: { from: '2026-11-17', to: '2026-11-17' } });
    await api('/activities', { query: { from: '2026-11-17', to: '2026-11-17' } });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('um servidor que não responde vira erro claro depois do tempo limite', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', (url, { signal }) => new Promise((_, rejeita) => {
      signal.addEventListener('abort', () => rejeita(new DOMException('abortado', 'AbortError')));
    }));
    const { api, REQUEST_TIMEOUT_MS } = await carrega();
    const p = api('/streak');
    const esperado = expect(p).rejects.toMatchObject({ code: 'TIMEOUT', message: 'O servidor demorou demais para responder. Tente de novo.' });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
    await esperado;
  });
});
