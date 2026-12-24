import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const env = process.env;
export const config = {
  root: path.resolve(here, '..'),
  port: Number(env.PORT || 8080),
  host: env.HOST || '0.0.0.0',
  databaseUrl: env.DATABASE_URL || 'postgres://icpm@localhost:5432/icpm',
  production: env.NODE_ENV === 'production',
  // Set to "true" only when a reverse proxy you control terminates TLS.
  trustProxy: env.TRUST_PROXY === 'true',
  secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : env.NODE_ENV === 'production',
  sessionHours: Number(env.SESSION_HOURS || 12),
  webDir: env.WEB_DIR || path.resolve(here, '../../web/dist'),
  i18nDir: env.I18N_DIR || path.resolve(here, '../../shared/i18n'),
  wikimediaApi: env.WIKIMEDIA_API || 'https://id.wikipedia.org/w/api.php',
  wikimediaTest: env.WIKIMEDIA_TEST === 'true',
  ai: {
    key: env.ANTHROPIC_API_KEY || '',
    model: env.ICPM_AI_MODEL || 'claude-opus-5-6',
    baseUrl: env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com',
  },
  maxUploadBytes: Number(env.MAX_UPLOAD_MB || 25) * 1024 * 1024,
};
