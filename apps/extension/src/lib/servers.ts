/** The API from `pnpm dev:server`, used when no env file sets WXT_API_BASE (builds read the live API from .env.production);
read by the manifest and by config.ts. */
export const DEFAULT_API_BASE = 'http://127.0.0.1:8787';
