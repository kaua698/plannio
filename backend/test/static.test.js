import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createStore } from '../src/stores.js';
import { signUp, testApp } from './helpers.js';

let dir;
let app;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'plannio-static-'));
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'index.html'), '<title>tela do plannio</title>');
  writeFileSync(path.join(dir, 'assets', 'a.js'), 'console.log(1)');
  writeFileSync(path.join(dir, 'assets', 'grande-Ab12Cd34.js'), `const texto = "${'plannio '.repeat(4000)}";`);
  mkdirSync(path.join(dir, 'imagens'));
  writeFileSync(path.join(dir, 'imagens', 'demo.avif'), Buffer.alloc(3000, 7));
  ({ app } = testApp({ staticDir: dir }));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('compressão e cache', () => {
  test('texto grande vai comprimido (Brotli ou gzip, o que o navegador aceitar)', async () => {
    const br = await request(app).get('/assets/grande-Ab12Cd34.js').set('Accept-Encoding', 'br, gzip');
    expect(br.headers['content-encoding']).toBe('br');
    const gz = await request(app).get('/assets/grande-Ab12Cd34.js').set('Accept-Encoding', 'gzip');
    expect(gz.headers['content-encoding']).toBe('gzip');
    const nada = await request(app).get('/assets/grande-Ab12Cd34.js').set('Accept-Encoding', 'identity');
    expect(nada.headers['content-encoding']).toBeUndefined();
  });

  test('respostas JSON grandes da API também vão comprimidas', async () => {
    const { app: a } = testApp();
    const ana = await signUp(a);
    for (let i = 0; i < 40; i += 1) await ana.post('/api/activities').send({ name: `Atividade ${i}`, date: '2026-11-04', startMinutes: 360 + i * 20, endMinutes: 375 + i * 20, now: { date: '2026-11-04', minutes: 300 } });
    const bruto = (r, cb) => { const partes = []; r.on('data', (c) => partes.push(c)); r.on('end', () => cb(null, Buffer.concat(partes))); };
    const res = await ana.get('/api/activities').query({ from: '2026-11-04', to: '2026-11-04', nowDate: '2026-11-04' }).set('Accept-Encoding', 'br').buffer(true).parse(bruto);
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBe('br');
    const lista = JSON.parse(brotliDecompressSync(res.body).toString());
    expect(lista).toHaveLength(40);
    expect(res.body.length).toBeLessThan(JSON.stringify(lista).length / 4);
  });

  test('imagem já comprimida não é comprimida de novo', async () => {
    const res = await request(app).get('/imagens/demo.avif').set('Accept-Encoding', 'br, gzip');
    expect(res.headers['content-encoding']).toBeUndefined();
  });

  test('arquivos com versão no nome ficam um ano no cache; a página e a API, nunca', async () => {
    expect((await request(app).get('/assets/a.js')).headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect((await request(app).get('/semana')).headers['cache-control']).toBe('no-cache');
    expect((await request(app).get('/')).headers['cache-control']).toBe('no-cache');
    expect((await request(app).get('/imagens/demo.avif')).headers['cache-control']).toBe('public, max-age=86400, stale-while-revalidate=604800');
    expect((await request(app).get('/api/health')).headers['cache-control']).toContain('no-store');
  });
});

describe('telas servidas pelo servidor', () => {
  test.each(['/', '/semana', '/configuracoes'])('GET %s devolve o index.html', async (url) => {
    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    expect(res.text).toContain('tela do plannio');
  });

  test('arquivos reais são servidos, e arquivo inexistente não vira página', async () => {
    expect((await request(app).get('/assets/a.js')).status).toBe(200);
    expect((await request(app).get('/assets/nao-existe.js')).status).toBe(404);
  });

  test('a API continua respondendo em JSON', async () => {
    const res = await request(app).get('/api/nada');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
  });

  test('sem pasta de telas, o servidor só atende a API', async () => {
    expect((await request(testApp().app).get('/semana')).status).toBe(404);
  });

  test('a página não depende de script inline, que a política de segurança bloqueia', async () => {
    const csp = (await request(app).get('/')).headers['content-security-policy'];
    expect(csp).toMatch(/script-src 'self'(;|$)/);
    const html = readFileSync(new URL('../../frontend/index.html', import.meta.url), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/);
  });
});

describe('createStore', () => {
  test('sem DATABASE_URL usa a memória', async () => {
    expect((await createStore({ databaseUrl: null })).kind).toBe('memory');
  });

  test('com DATABASE_URL usa o Postgres, sem conectar até a primeira consulta', async () => {
    expect((await createStore({ databaseUrl: 'postgresql://x:x@localhost:1/x' })).kind).toBe('prisma');
  });
});
