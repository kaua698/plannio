export class ApiError extends Error {
  constructor(status, error = {}) {
    super(error.message || 'Algo deu errado. Tente novamente.');
    this.name = 'ApiError';
    this.status = status;
    this.code = error.code || 'INTERNAL';
    this.fields = error.fields || {};
    this.overlaps = error.overlaps || [];
  }
}

// http: servidor e banco de dados de verdade, o padrão em qualquer execução.
// demo: dados só neste navegador, usado nos testes de tela e em `npm run dev:demo`.
export const API_MODE = import.meta.env.VITE_API_MODE
  || (['test', 'demo'].includes(import.meta.env.MODE) ? 'demo' : 'http');
export const NETWORK_MESSAGE = 'Não foi possível salvar. Verifique sua conexão.';
const SERVER_DOWN = { code: 'SERVER_DOWN', message: 'O servidor não está respondendo. Tente de novo em instantes.' };

const queryString = (query) => {
  const entries = Object.entries(query || {}).filter(([, v]) => v !== undefined && v !== null);
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

// Tempo máximo de espera por uma resposta. Sem ele, uma conexão travada deixaria a tela esperando para sempre.
export const REQUEST_TIMEOUT_MS = 20000;
const TIMEOUT = { code: 'TIMEOUT', message: 'O servidor demorou demais para responder. Tente de novo.' };

async function viaHttp(method, path, query, body) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), REQUEST_TIMEOUT_MS);
  try {
    let res;
    try {
      res = await fetch(`/api${path}${queryString(query)}`, {
        method,
        credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
        signal: controle.signal,
      });
    } catch {
      if (controle.signal.aborted) throw new ApiError(0, TIMEOUT);
      throw new ApiError(0, { code: 'NETWORK', message: NETWORK_MESSAGE });
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { status: res.status, body: data };
  } finally {
    clearTimeout(timer);
  }
}

// Leituras iguais feitas ao mesmo tempo (ex.: duas partes da tela pedindo a mesma lista) compartilham a requisição.
// Categorias e repetições mudam pouco: ficam guardadas por 30 s, e qualquer alteração feita aqui apaga a cópia.
const emAndamento = new Map();
const guardado = new Map();
// Muda a cada alteração: uma leitura iniciada antes dela já pode estar velha.
let alteracoes = 0;
const alterou = () => { alteracoes += 1; guardado.clear(); emAndamento.clear(); };
const GUARDAR_MS = 30000;
const GUARDAVEIS = new Set(['/categories', '/routines']);

function lerHttp(path, query) {
  const chave = `${path}${queryString(query)}`;
  const copia = guardado.get(chave);
  if (copia && Date.now() - copia.em < GUARDAR_MS) return Promise.resolve(copia.resposta);
  if (emAndamento.has(chave)) return emAndamento.get(chave);
  const antes = alteracoes;
  const p = viaHttp('GET', path, query).then((resposta) => {
    if (GUARDAVEIS.has(path) && resposta.status === 200 && antes === alteracoes) guardado.set(chave, { resposta, em: Date.now() });
    return resposta;
  }).finally(() => { if (emAndamento.get(chave) === p) emAndamento.delete(chave); });
  emAndamento.set(chave, p);
  return p;
}

function chamarHttp(method, path, query, body) {
  if (method === 'GET') return lerHttp(path, query);
  alterou();
  return viaHttp(method, path, query, body).finally(alterou);
}

// Chamada única para a API, seja a de demonstração (no navegador) ou a do servidor.
export async function api(path, { method = 'GET', body, query } = {}) {
  const { status, body: data } = API_MODE === 'http'
    ? await chamarHttp(method, path, query, body)
    : await (await import('./demo/router.js')).handleDemo({ method, path, query: query || {}, body: body || {} });
  if (status >= 400) {
    if (status === 401) guardado.clear();
    if (status === 401 && !path.startsWith('/auth/') && path !== '/me') window.dispatchEvent(new Event('plannio:session-expired'));
    throw new ApiError(status, data?.error ?? (status >= 502 ? SERVER_DOWN : undefined));
  }
  return data;
}
