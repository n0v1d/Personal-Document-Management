import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Config {
  dataDir: string;
  masterKey: Buffer;
  setupToken: string;
  maxFileBytes: number;
  trustProxy: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dataDir = env.DATA_DIR || './data';
  mkdirSync(join(dataDir, 'files'), { recursive: true, mode: 0o700 });

  let hex = env.VAULT_MASTER_KEY?.trim();
  if (!hex) {
    const keyPath = join(dataDir, 'master.key');
    if (!existsSync(keyPath)) writeFileSync(keyPath, randomBytes(32).toString('hex'), { mode: 0o600 });
    hex = readFileSync(keyPath, 'utf8').trim();
  }
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('VAULT_MASTER_KEY must be 64 hex characters');

  return {
    dataDir,
    masterKey: Buffer.from(hex, 'hex'),
    setupToken: env.SETUP_TOKEN?.trim() || randomBytes(6).toString('hex'),
    maxFileBytes: Number(env.MAX_FILE_MB || 30) * 1024 * 1024,
    trustProxy: env.TRUST_PROXY === 'true',
  };
}
