import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

export function openDb(dataDir: string): DatabaseSync {
  const db = new DatabaseSync(join(dataDir, 'vault.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin','member')),
      password TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('document','vehicle')),
      owner_id TEXT NOT NULL REFERENCES users(id),
      vehicle_id TEXT REFERENCES items(id) ON DELETE SET NULL,
      data BLOB NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shares (
      item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      permission TEXT NOT NULL CHECK (permission IN ('view','edit')),
      PRIMARY KEY (item_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      meta BLOB NOT NULL,
      size INTEGER NOT NULL
    );
  `);
  return db;
}
