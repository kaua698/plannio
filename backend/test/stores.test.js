import { expect, test } from 'vitest';
import { createStore, poolConfig } from '../src/stores.js';

test('a conexão com o banco tem tempo limite: não fica esperando para sempre', () => {
  const local = poolConfig('postgresql://x@y/z', {});
  expect(local.connectionTimeoutMillis).toBe(10000);
  expect(local.statement_timeout).toBe(15000);
  const vercel = poolConfig('postgresql://x@y/z', { VERCEL: '1' });
  expect(vercel).toMatchObject({ max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
});

test('um banco que não responde vira erro em vez de travar a requisição', async () => {
  // 10.255.255.1 não responde (nem recusa): sem tempo limite, a conexão esperaria indefinidamente.
  const store = await createStore({ databaseUrl: 'postgresql://u:p@10.255.255.1:5432/x', connectionTimeoutMillis: 300 });
  const inicio = Date.now();
  await expect(store.transaction((tx) => tx.users.findMany({}))).rejects.toThrow();
  expect(Date.now() - inicio).toBeLessThan(5000);
}, 10000);
