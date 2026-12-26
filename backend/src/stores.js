import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { createMemoryStore } from '@plannio/shared/core/index';
import { createPrismaStore } from './prismaStore.js';

// Conexões com o banco: sem tempo limite, o pg espera para sempre por um banco que não responde.
// 10 s para conectar e 15 s por consulta; na Vercel, poucas conexões, fechadas logo quando ficam paradas.
export function poolConfig(connectionString, env = process.env, { connectionTimeoutMillis = 10000 } = {}) {
  const base = { connectionString, connectionTimeoutMillis, statement_timeout: 15000 };
  return env.VERCEL ? { ...base, max: 3, idleTimeoutMillis: 5000 } : base;
}

// Escolhe onde os dados ficam. Sem DATABASE_URL, em memória: tudo some ao reiniciar.
export async function createStore(config) {
  if (!config.databaseUrl) {
    console.warn('DATABASE_URL não definida: usando banco em memória. Os dados somem ao reiniciar.');
    return createMemoryStore();
  }
  const pool = poolConfig(config.databaseUrl, process.env, config.connectionTimeoutMillis ? { connectionTimeoutMillis: config.connectionTimeoutMillis } : {});
  return createPrismaStore(new PrismaClient({ adapter: new PrismaPg(pool) }));
}
