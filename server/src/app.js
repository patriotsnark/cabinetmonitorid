import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fstatic from '@fastify/static';
import fs from 'node:fs';
import { config } from './config.js';
import { ApiError } from './db.js';
import publicRoutes from './public.js';
import adminRoutes from './admin.js';

export async function buildApp({ logger = true, rateMax = 600 } = {}) {
  const app = Fastify({ logger: logger && { level: 'info', redact: ['req.headers.cookie', 'req.headers["x-csrf-token"]'] }, trustProxy: config.trustProxy, bodyLimit: 1024 * 1024 });
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'"], scriptSrc: ["'self'"], fontSrc: ["'self'"], connectSrc: ["'self'"], frameAncestors: ["'none'"], upgradeInsecureRequests: null } },
    hsts: config.secureCookies, crossOriginResourcePolicy: { policy: 'cross-origin' }, crossOriginOpenerPolicy: config.secureCookies,
  });
  await app.register(cookie);
  await app.register(rateLimit, { max: rateMax, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { fileSize: config.maxUploadBytes, files: 1, fields: 10 } });
  app.setErrorHandler((err, req, rep) => {
    if (err instanceof ApiError) return rep.code(err.status).send({ error: err.code, params: err.params });
    if (err.statusCode === 429) return rep.code(429).send({ error: 'rate_limited' });
    if (['23503', '22P02', '23514', '22003', '22008'].includes(err.code)) return rep.code(400).send({ error: 'invalid_value' });
    if (err.code === '23505') return rep.code(409).send({ error: 'already_exists' });
    if (err.statusCode && err.statusCode < 500) return rep.code(err.statusCode).send({ error: 'bad_request' });
    req.log.error(err);
    return rep.code(500).send({ error: 'server_error' });
  });
  await app.register(publicRoutes, { prefix: '/api/v1' });
  await app.register(adminRoutes, { prefix: '/api/v1/admin' });
  if (fs.existsSync(config.webDir)) {
    await app.register(fstatic, { root: config.webDir, wildcard: false, cacheControl: false, setHeaders: (r, p) => { r.header('cache-control', /assets\//.test(p) ? 'public, max-age=31536000, immutable' : 'no-cache'); } });
  }
  app.setNotFoundHandler((req, rep) => {
    if (req.url.startsWith('/api/') || req.method !== 'GET' || !fs.existsSync(config.webDir)) return rep.code(404).send({ error: 'not_found' });
    return rep.header('cache-control', 'no-cache').sendFile('index.html');
  });
  return app;
}
