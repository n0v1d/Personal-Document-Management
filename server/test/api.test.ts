import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

const dir = mkdtempSync(join(tmpdir(), 'vault-test-'));
const config = loadConfig({ DATA_DIR: dir, VAULT_MASTER_KEY: randomBytes(32).toString('hex'), SETUP_TOKEN: 'code' });
const { server } = createApp(config);
let base = '';

before(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
});
after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined,
  });
  const binary = res.headers.get('content-type') === 'application/octet-stream';
  return { status: res.status, body: (binary ? Buffer.from(await res.arrayBuffer()) : await res.json()) as any };
}

let admin = '';
let mum = '';
let kid = '';
let mumId = '';
let kidId = '';

test('setup needs the code and only works once', async () => {
  const account = { username: 'dad', name: 'Dad', password: 'password123' };
  assert.equal((await call('GET', '/health')).body.needsSetup, true);
  assert.equal((await call('POST', '/setup', undefined, { ...account, setupToken: 'wrong' })).status, 403);
  const ok = await call('POST', '/setup', undefined, { ...account, setupToken: 'code' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.role, 'admin');
  admin = ok.body.token;
  assert.equal((await call('POST', '/setup', undefined, { ...account, setupToken: 'code' })).status, 409);
});

test('only admins manage accounts', async () => {
  for (const username of ['mum', 'kid']) {
    const made = await call('POST', '/users', admin, { username, name: username, password: 'password123' });
    assert.equal(made.status, 200);
    const login = await call('POST', '/login', undefined, { username, password: 'password123' });
    if (username === 'mum') [mum, mumId] = [login.body.token, made.body.id];
    else [kid, kidId] = [login.body.token, made.body.id];
  }
  assert.equal((await call('GET', '/users', mum)).status, 403);
  assert.equal((await call('GET', '/items')).status, 401);
});

test('documents are private until shared, and view is read-only', async () => {
  const made = await call('POST', '/items', mum, { kind: 'document', data: { title: 'SECRET-PASSPORT' } });
  const id = made.body.id;
  const upload = await call('POST', `/items/${id}/files?name=p.jpg&mime=image/jpeg`, mum, new TextEncoder().encode('SECRET-BYTES'));
  const fileId = upload.body.files[0].id;

  assert.equal((await call('GET', '/items', kid)).body.length, 0);
  assert.equal((await call('GET', `/files/${fileId}`, kid)).status, 404);
  assert.equal((await call('GET', '/items', admin)).body.length, 1);

  await call('PUT', `/items/${id}/shares`, mum, { shares: [{ userId: kidId, permission: 'view' }] });
  assert.equal((await call('GET', `/files/${fileId}`, kid)).body.toString(), 'SECRET-BYTES');
  assert.equal((await call('PUT', `/items/${id}`, kid, { data: { title: 'x' } })).status, 403);
  assert.equal((await call('DELETE', `/items/${id}`, kid)).status, 403);
  assert.equal((await call('PUT', `/items/${id}/shares`, kid, { shares: [] })).status, 403);

  await call('PUT', `/items/${id}/shares`, mum, { shares: [] });
  assert.equal((await call('GET', '/items', kid)).body.length, 0);
});

test('nothing readable is stored on disk', () => {
  const blobs = [
    ...readdirSync(join(dir, 'files')).map((f) => readFileSync(join(dir, 'files', f))),
    ...readdirSync(dir).filter((f) => f.startsWith('vault.db')).map((f) => readFileSync(join(dir, f))),
  ];
  for (const blob of blobs) assert.equal(blob.includes('SECRET'), false);
});

test('sharing a vehicle shares its documents', async () => {
  const car = (await call('POST', '/items', admin, { kind: 'vehicle', data: { title: 'Car' } })).body;
  await call('POST', '/items', admin, { kind: 'document', data: { title: 'PUC', vehicleId: car.id } });
  await call('PUT', `/items/${car.id}/shares`, admin, { shares: [{ userId: '*', permission: 'view' }] });
  const seen = (await call('GET', '/items', kid)).body;
  assert.deepEqual(seen.map((i: any) => i.data.title).sort(), ['Car', 'PUC']);
  assert.equal(seen.every((i: any) => !i.canEdit), true);
  // View access to a vehicle does not allow attaching documents to it.
  assert.equal((await call('POST', '/items', kid, { kind: 'document', data: { title: 'x', vehicleId: car.id } })).status, 403);
});

test('disabling an account ends its sessions', async () => {
  await call('PATCH', `/users/${mumId}`, admin, { disabled: true });
  assert.equal((await call('GET', '/items', mum)).status, 401);
  assert.equal((await call('POST', '/login', undefined, { username: 'mum', password: 'password123' })).status, 401);
});

test('repeated wrong passwords are locked out', async () => {
  for (let i = 0; i < 5; i++) await call('POST', '/login', undefined, { username: 'kid', password: 'nope' });
  assert.equal((await call('POST', '/login', undefined, { username: 'kid', password: 'password123' })).status, 429);
});

test('people can delete their own account, and their documents go with it', async () => {
  const made = await call('POST', '/users', admin, { username: 'gran', name: 'Gran', password: 'password123' });
  assert.equal(made.status, 200);
  const gran = (await call('POST', '/login', undefined, { username: 'gran', password: 'password123' })).body.token;
  const item = await call('POST', '/items', gran, { kind: 'document', data: { title: 'Pension', category: 'other', dates: [] } });
  assert.equal(item.status, 200);
  assert.equal((await call('DELETE', '/me', gran, { password: 'wrong-password' })).status, 403);
  assert.equal((await call('DELETE', '/me', gran, { password: 'password123' })).status, 200);
  assert.equal((await call('GET', '/items', gran)).status, 401);
  assert.ok(!(await call('GET', '/items', admin)).body.some((i: any) => i.id === item.body.id));
});

test('the only admin cannot delete their account while others remain', async () => {
  assert.equal((await call('DELETE', '/me', admin, { password: 'password123' })).status, 400);
});
