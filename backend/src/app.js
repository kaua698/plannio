import path from 'node:path';
import zlib from 'node:zlib';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createHasher } from './lib/password.js';
import { createSession } from './lib/session.js';
import { requireAuth } from './middlewares/requireAuth.js';
import { errorHandler, notFoundRoute } from './middlewares/errorHandler.js';
import { noStore, sameOrigin } from './middlewares/security.js';
import { authRoutes, meRoutes } from './routes/auth.js';
import { dataRoutes } from './routes/data.js';

// Cache no navegador: arquivos do build têm a versão no nome (assets/index-AbC123.js), então podem ficar um ano;
// as imagens públicas não têm, então ficam um dia e são revalidadas; a página sempre confere se há versão nova.
const UM_ANO = 'public, max-age=31536000, immutable';
const IMAGENS = 'public, max-age=86400, stale-while-revalidate=604800';
function cacheDosArquivos(staticDir) {
  return (res, arquivo) => {
    const [pasta] = path.relative(staticDir, arquivo).split(path.sep);
    if (pasta === 'assets') res.setHeader('Cache-Control', UM_ANO);
    else if (pasta === 'imagens') res.setHeader('Cache-Control', IMAGENS);
    else if (arquivo.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  };
}

// Monta o Express sem escutar porta. O store (memória ou Postgres) vem de fora.
export function createApp({
  store, jwtSecret, nodeEnv = 'development', hashParams, clock = Date.now, staticDir, appUrl = 'http://localhost:5173',
} = {}) {
  if (!store) throw new Error('createApp precisa de um store.');
  if (!jwtSecret) throw new Error('createApp precisa de jwtSecret.');
  const production = nodeEnv === 'production';
  const hasher = createHasher(hashParams);
  const session = createSession({ jwtSecret, secure: production });
  const auth = requireAuth({ store, session, clock });
  const deps = { store, hasher, session, auth, clock };

  const app = express();
  app.disable('x-powered-by');
  // Atrás da hospedagem, o IP de quem acessa vem do proxy; sem isso o limite de login valeria para todos juntos.
  if (production) app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: production ? [] : null } } }));
  // Brotli quando o navegador aceita (gzip senão), em nível leve para não pesar no processador.
  // Imagens e fontes já vêm comprimidas e ficam de fora (o pacote só comprime tipos de texto).
  app.use(compression({ brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.use(noStore, sameOrigin(appUrl));
  api.get('/health', (req, res) => res.json({ status: 'ok' }));
  api.use('/auth', authRoutes(deps));
  api.use('/me', meRoutes(deps));
  api.use(dataRoutes(deps));
  api.use(notFoundRoute);
  app.use('/api', api);
  if (staticDir) {
    app.use(express.static(staticDir, { setHeaders: cacheDosArquivos(staticDir) }));
    // Rotas do React devolvem a página; caminhos com extensão são arquivos que não existem.
    app.get('*', (req, res, next) => {
      if (path.extname(req.path)) return next();
      res.set('Cache-Control', 'no-cache');
      return res.sendFile(path.join(staticDir, 'index.html'), { cacheControl: false });
    });
  }
  app.use(errorHandler);
  return app;
}
