import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from './config.ts';
import { hashPassword, newToken, open, seal, sha256, verifyPassword } from './crypto.ts';
import { openDb } from './db.ts';

const SESSION_MS = 30 * 24 * 3600 * 1000;
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

type User = { id: string; username: string; name: string; role: 'admin' | 'member'; password: string; disabled: number };
type ItemRow = { id: string; kind: 'document' | 'vehicle'; owner_id: string; vehicle_id: string | null; data: Uint8Array; updated_at: number };
type Share = { userId: string; permission: 'view' | 'edit' };

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const publicUser = (u: User) => ({ id: u.id, username: u.username, name: u.name, role: u.role, disabled: !!u.disabled });

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readBody(req, 1024 * 1024);
  if (!raw.length) return {};
  try {
    const value = JSON.parse(raw.toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // reported below
  }
  throw new HttpError(400, 'Invalid JSON');
}

function str(v: unknown, field: string, min = 1, max = 200): string {
  if (typeof v !== 'string' || v.trim().length < min || v.length > max) {
    throw new HttpError(400, `${field} must be ${min}-${max} characters`);
  }
  return v.trim();
}

function password(v: unknown): string {
  if (typeof v !== 'string' || v.length < 8 || v.length > 200) throw new HttpError(400, 'Password must be at least 8 characters');
  return v;
}

export function createApp(config: Config) {
  const db = openDb(config.dataDir);
  const failures = new Map<string, { count: number; until: number }>();
  const filePath = (id: string) => join(config.dataDir, 'files', id);

  const userById = (id: string) => db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
  const itemById = (id: string) => db.prepare('SELECT * FROM items WHERE id = ?').get(id) as ItemRow | undefined;
  const sharesOf = (id: string) =>
    db.prepare('SELECT user_id AS userId, permission FROM shares WHERE item_id = ?').all(id) as unknown as Share[];
  const hasUsers = () => !!db.prepare('SELECT 1 FROM users LIMIT 1').get();

  /** Owner and admin get full rights; others get what was shared directly or through the linked vehicle. */
  function access(user: User, item: ItemRow): 'none' | 'view' | 'edit' | 'manage' {
    if (user.role === 'admin' || item.owner_id === user.id) return 'manage';
    const granted = sharesOf(item.id).filter((s) => s.userId === user.id || s.userId === '*').map((s) => s.permission);
    if (item.vehicle_id) {
      const vehicle = itemById(item.vehicle_id);
      if (vehicle) {
        const via = access(user, vehicle);
        if (via !== 'none') granted.push(via === 'view' ? 'view' : 'edit');
      }
    }
    return granted.includes('edit') ? 'edit' : granted.length ? 'view' : 'none';
  }

  function requireItem(user: User, id: string, level: 'view' | 'edit' | 'manage'): ItemRow {
    const item = itemById(id);
    const rank = { none: 0, view: 1, edit: 2, manage: 3 };
    const have = item ? access(user, item) : 'none';
    // Items you cannot see are indistinguishable from missing ones.
    if (!item || have === 'none') throw new HttpError(404, 'Not found');
    if (rank[have] < rank[level]) throw new HttpError(403, 'You do not have permission to do that');
    return item;
  }

  function toClient(user: User, item: ItemRow) {
    const files = (db.prepare('SELECT id, meta, size FROM files WHERE item_id = ?').all(item.id) as unknown as
      { id: string; meta: Uint8Array; size: number }[]).map((f) => ({
      id: f.id,
      size: f.size,
      ...JSON.parse(open(config.masterKey, Buffer.from(f.meta), `meta:${f.id}`).toString()),
    }));
    const level = access(user, item);
    return {
      id: item.id,
      kind: item.kind,
      ownerId: item.owner_id,
      updatedAt: item.updated_at,
      data: {
        ...JSON.parse(open(config.masterKey, Buffer.from(item.data), `item:${item.id}`).toString()),
        vehicleId: item.vehicle_id ?? undefined,
      },
      files,
      shares: level === 'manage' ? sharesOf(item.id) : [],
      canEdit: level !== 'view',
      canManage: level === 'manage',
    };
  }

  /** Validates client data and splits off the vehicle link, which lives in its own column for access checks. */
  function parseItemData(user: User, kind: string, input: unknown, currentVehicle: string | null) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'data is required');
    const { vehicleId, ...data } = input as Record<string, unknown>;
    str(data.title, 'title');
    let link: string | null = null;
    if (kind === 'document' && vehicleId) {
      link = str(vehicleId, 'vehicleId');
      if (link !== currentVehicle && requireItem(user, link, 'edit').kind !== 'vehicle') {
        throw new HttpError(400, 'vehicleId must be a vehicle');
      }
    }
    return { data, link };
  }

  const sealItem = (id: string, data: unknown) => seal(config.masterKey, Buffer.from(JSON.stringify(data)), `item:${id}`);

  async function removeItem(id: string) {
    const files = db.prepare('SELECT id FROM files WHERE item_id = ?').all(id) as unknown as { id: string }[];
    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    for (const f of files) await rm(filePath(f.id), { force: true });
  }

  function checkLock(key: string) {
    const f = failures.get(key);
    if (f && f.count >= MAX_FAILURES && f.until > Date.now()) throw new HttpError(429, 'Too many attempts. Try again later.');
    if (f && f.until <= Date.now()) failures.delete(key);
  }
  function recordFailure(key: string) {
    const count = (failures.get(key)?.count ?? 0) + 1;
    failures.set(key, { count, until: Date.now() + LOCKOUT_MS });
  }

  /** Behind a reverse proxy every request comes from the proxy, which appends the real address. */
  function clientAddress(req: IncomingMessage) {
    const forwarded = config.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim() : '';
    return forwarded || req.socket.remoteAddress;
  }

  function startSession(user: User) {
    const token = newToken();
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha256(token), user.id, Date.now() + SESSION_MS);
    return { token, user: publicUser(user) };
  }

  async function addUser(body: Record<string, unknown>, role: 'admin' | 'member'): Promise<User> {
    const username = str(body.username, 'username', 3, 40);
    const name = str(body.name, 'name', 1, 80);
    const hash = await hashPassword(password(body.password));
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new HttpError(409, 'Username already taken');
    const id = randomUUID();
    db.prepare('INSERT INTO users (id, username, name, role, password) VALUES (?, ?, ?, ?, ?)').run(id, username, name, role, hash);
    return userById(id)!;
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<unknown> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const [root, resource, id, sub] = url.pathname.split('/').filter(Boolean);
    const method = req.method ?? 'GET';
    const is = (m: string, r: string, needsId = false, s?: string) =>
      method === m && resource === r && !!id === needsId && sub === s;
    if (root !== 'api') throw new HttpError(404, 'Not found');

    if (is('GET', 'health')) return { app: 'kagzat', version: 1, needsSetup: !hasUsers() };

    if (is('POST', 'setup')) {
      const ip = `setup:${clientAddress(req)}`;
      checkLock(ip);
      const body = await readJson(req);
      if (hasUsers()) throw new HttpError(409, 'Server is already set up');
      if (body.setupToken !== config.setupToken) {
        recordFailure(ip);
        throw new HttpError(403, 'Wrong setup code. Check the server logs.');
      }
      const hash = await hashPassword(password(body.password));
      const username = str(body.username, 'username', 3, 40);
      const name = str(body.name, 'name', 1, 80);
      // Re-checked after the await so two concurrent requests cannot both create an admin.
      if (hasUsers()) throw new HttpError(409, 'Server is already set up');
      const userId = randomUUID();
      db.prepare("INSERT INTO users (id, username, name, role, password) VALUES (?, ?, ?, 'admin', ?)").run(userId, username, name, hash);
      return startSession(userById(userId)!);
    }

    if (is('POST', 'login')) {
      const body = await readJson(req);
      const username = str(body.username, 'username', 1, 40).toLowerCase();
      const key = `login:${username}:${clientAddress(req)}`;
      checkLock(key);
      const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as User | undefined;
      const ok = typeof body.password === 'string' && !!user && (await verifyPassword(body.password, user.password));
      if (!ok || !user || user.disabled) {
        recordFailure(key);
        throw new HttpError(401, 'Wrong username or password');
      }
      failures.delete(key);
      return startSession(user);
    }

    // Everything below needs a session.
    const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
    const session = db.prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?').get(sha256(token), Date.now()) as
      { user_id: string } | undefined;
    const me = session && userById(session.user_id);
    if (!me || me.disabled) throw new HttpError(401, 'Please sign in again');
    const requireAdmin = () => {
      if (me.role !== 'admin') throw new HttpError(403, 'Admin only');
    };

    if (is('POST', 'logout')) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
      return {};
    }
    if (is('GET', 'me')) return publicUser(me);
    if (is('DELETE', 'me')) {
      const body = await readJson(req);
      const key = `delete:${me.id}`;
      checkLock(key);
      if (typeof body.password !== 'string' || !(await verifyPassword(body.password, me.password))) {
        recordFailure(key);
        throw new HttpError(403, 'Password is wrong');
      }
      const others = db.prepare('SELECT * FROM users WHERE id != ?').all(me.id) as unknown as User[];
      // Someone must remain able to manage the family's accounts.
      if (me.role === 'admin' && others.length && !others.some((u) => u.role === 'admin' && !u.disabled)) {
        throw new HttpError(400, 'Make another family member an admin first');
      }
      const owned = db.prepare('SELECT id FROM items WHERE owner_id = ?').all(me.id) as unknown as { id: string }[];
      for (const item of owned) await removeItem(item.id);
      db.prepare('DELETE FROM shares WHERE user_id = ?').run(me.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(me.id);
      return {};
    }
    if (is('POST', 'password')) {
      const body = await readJson(req);
      if (typeof body.current !== 'string' || !(await verifyPassword(body.current, me.password))) {
        throw new HttpError(403, 'Current password is wrong');
      }
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await hashPassword(password(body.next)), me.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(me.id, sha256(token));
      return {};
    }
    if (is('GET', 'family')) {
      return db.prepare('SELECT id, name FROM users WHERE disabled = 0 ORDER BY name').all();
    }

    if (is('GET', 'users')) {
      requireAdmin();
      return (db.prepare('SELECT * FROM users ORDER BY name').all() as unknown as User[]).map(publicUser);
    }
    if (is('POST', 'users')) {
      requireAdmin();
      const body = await readJson(req);
      return publicUser(await addUser(body, body.role === 'admin' ? 'admin' : 'member'));
    }
    if (is('PATCH', 'users', true)) {
      requireAdmin();
      const body = await readJson(req);
      const target = userById(id);
      if (!target) throw new HttpError(404, 'Not found');
      const role = body.role === 'admin' || body.role === 'member' ? body.role : target.role;
      const disabled = typeof body.disabled === 'boolean' ? Number(body.disabled) : target.disabled;
      // An admin cannot lock themselves out, which also guarantees one active admin remains.
      if (target.id === me.id && (role !== 'admin' || disabled)) throw new HttpError(400, 'You cannot remove your own admin access');
      const hash = body.password === undefined ? target.password : await hashPassword(password(body.password));
      db.prepare('UPDATE users SET role = ?, disabled = ?, password = ? WHERE id = ?').run(role, disabled, hash, id);
      if (disabled || body.password !== undefined) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
      return publicUser(userById(id)!);
    }
    if (is('DELETE', 'users', true)) {
      requireAdmin();
      if (id === me.id) throw new HttpError(400, 'You cannot delete yourself');
      if (!userById(id)) throw new HttpError(404, 'Not found');
      // Their documents are kept and handed to the admin doing the deletion.
      db.prepare('UPDATE items SET owner_id = ? WHERE owner_id = ?').run(me.id, id);
      db.prepare('DELETE FROM shares WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
      return {};
    }

    if (is('GET', 'items')) {
      const rows = db.prepare('SELECT * FROM items ORDER BY updated_at DESC').all() as unknown as ItemRow[];
      return rows.filter((r) => access(me, r) !== 'none').map((r) => toClient(me, r));
    }
    if (is('POST', 'items')) {
      const body = await readJson(req);
      const kind = body.kind === 'vehicle' ? 'vehicle' : 'document';
      const { data, link } = parseItemData(me, kind, body.data, null);
      const itemId = randomUUID();
      db.prepare('INSERT INTO items VALUES (?, ?, ?, ?, ?, ?)').run(itemId, kind, me.id, link, sealItem(itemId, data), Date.now());
      return toClient(me, itemById(itemId)!);
    }
    if (is('PUT', 'items', true)) {
      const body = await readJson(req);
      const item = requireItem(me, id, 'edit');
      const { data, link } = parseItemData(me, item.kind, body.data, item.vehicle_id);
      // Moving a document between vehicles changes who can see it, so it needs manage rights.
      if (link !== item.vehicle_id) requireItem(me, id, 'manage');
      db.prepare('UPDATE items SET vehicle_id = ?, data = ?, updated_at = ? WHERE id = ?').run(link, sealItem(id, data), Date.now(), id);
      return toClient(me, itemById(id)!);
    }
    if (is('DELETE', 'items', true)) {
      requireItem(me, id, 'manage');
      await removeItem(id);
      return {};
    }
    if (is('PUT', 'items', true, 'shares')) {
      const body = await readJson(req);
      requireItem(me, id, 'manage');
      if (!Array.isArray(body.shares)) throw new HttpError(400, 'shares must be a list');
      const shares = (body.shares as Share[]).map((s) => {
        const userId = str(s?.userId, 'userId');
        if (userId !== '*' && !userById(userId)) throw new HttpError(400, 'Unknown user');
        return { userId, permission: s.permission === 'edit' ? 'edit' : 'view' };
      });
      db.prepare('DELETE FROM shares WHERE item_id = ?').run(id);
      const insert = db.prepare('INSERT OR REPLACE INTO shares VALUES (?, ?, ?)');
      for (const s of shares) insert.run(id, s.userId, s.permission);
      return toClient(me, itemById(id)!);
    }
    if (is('POST', 'items', true, 'files')) {
      requireItem(me, id, 'edit');
      const meta = {
        name: str(url.searchParams.get('name'), 'name'),
        mime: str(url.searchParams.get('mime'), 'mime', 3, 100),
      };
      const bytes = await readBody(req, config.maxFileBytes);
      if (!bytes.length) throw new HttpError(400, 'Empty file');
      const fileId = randomUUID();
      await writeFile(filePath(fileId), seal(config.masterKey, bytes, `file:${fileId}`), { mode: 0o600 });
      db.prepare('INSERT INTO files VALUES (?, ?, ?, ?)').run(
        fileId, id, seal(config.masterKey, Buffer.from(JSON.stringify(meta)), `meta:${fileId}`), bytes.length);
      db.prepare('UPDATE items SET updated_at = ? WHERE id = ?').run(Date.now(), id);
      return toClient(me, itemById(id)!);
    }
    if (resource === 'files' && id && !sub && (method === 'GET' || method === 'DELETE')) {
      const file = db.prepare('SELECT item_id FROM files WHERE id = ?').get(id) as { item_id: string } | undefined;
      if (!file) throw new HttpError(404, 'Not found');
      requireItem(me, file.item_id, method === 'GET' ? 'view' : 'edit');
      if (method === 'DELETE') {
        db.prepare('DELETE FROM files WHERE id = ?').run(id);
        await rm(filePath(id), { force: true });
        return {};
      }
      const bytes = open(config.masterKey, await readFile(filePath(id)), `file:${id}`);
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }).end(bytes);
      return undefined;
    }
    throw new HttpError(404, 'Not found');
  }

  const server = createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('cache-control', 'no-store');
    try {
      const result = await route(req, res);
      if (result !== undefined) res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      if (res.headersSent) return void res.end();
      res.writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: status === 500 ? 'Server error' : (err as Error).message }));
    }
  });
  server.on('close', () => db.close());
  return { server, needsSetup: () => !hasUsers() };
}
