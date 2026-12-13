import { existsSync } from 'node:fs';

/** Loads `.env` from the current directory into `process.env`. Bun and Deno do this on their own. */
export function loadDotEnv(file = '.env') {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}
