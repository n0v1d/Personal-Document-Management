import { getRandomBytes, randomUUID } from 'expo-crypto';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { hasMagic, lengthBytes, MAGIC, readLength, SALT_BYTES } from '../lib/backupFormat';
import type { Item } from '../lib/types';
import { decrypt, encrypt } from '../security/aes';
import { deriveKey } from '../security/vault';
import type { Backend } from './backend';

const root = () => new Directory(Paths.document, 'vault');
const indexFile = () => new File(root(), 'index.enc');
const blobFile = (id: string) => new File(root(), `${id}.enc`);

export interface LocalBackend extends Backend {
  /** Writes everything to `out`, encrypted with a key made from `password` so another phone can read it. */
  backup(out: File, password: string): Promise<void>;
  /** Adds what is in the backup and not already here. Nothing is overwritten. Returns how many items were added. */
  restore(source: File, password: string): Promise<number>;
}

export function eraseLocalData() {
  if (root().exists) root().delete();
}

/** Offline vault: an encrypted index plus one encrypted blob per attachment, in the app's private storage. */
export function createLocalBackend(key: Uint8Array): LocalBackend {
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<Item[]> {
    if (!indexFile().exists) return [];
    return JSON.parse(new TextDecoder().decode(await decrypt(key, await indexFile().bytes())));
  }

  async function save(items: Item[]) {
    const tmp = new File(root(), 'index.tmp');
    await tmp.write(await encrypt(key, new TextEncoder().encode(JSON.stringify(items))));
    await tmp.move(indexFile(), { overwrite: true });
  }

  /** Writes run one at a time so two edits cannot overwrite each other. */
  function change<T>(fn: (items: Item[]) => Promise<T> | T): Promise<T> {
    const result = queue.then(async () => {
      root().create({ intermediates: true, idempotent: true });
      const items = await load();
      const value = await fn(items);
      await save(items);
      return value;
    });
    queue = result.catch(() => {});
    return result;
  }

  const find = (items: Item[], id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) throw new Error('Not found');
    return item;
  };

  async function backup(out: File, password: string) {
    const items = await load();
    const salt = getRandomBytes(SALT_BYTES);
    const backupKey = await deriveKey(password, salt);
    out.create({ overwrite: true });
    const handle = out.open(FileMode.ReadWrite);
    try {
      const record = async (plain: Uint8Array) => {
        const sealed = await encrypt(backupKey, plain);
        await handle.writeBytes(lengthBytes(sealed.length));
        await handle.writeBytes(sealed);
      };
      await handle.writeBytes(MAGIC);
      await handle.writeBytes(salt);
      await record(new TextEncoder().encode(JSON.stringify(items)));
      // One file at a time, so a large vault is never all in memory at once.
      for (const item of items) {
        for (const f of item.files) await record(await decrypt(key, await blobFile(f.id).bytes()));
      }
    } finally {
      handle.close();
    }
  }

  async function restore(source: File, password: string) {
    const handle = source.open(FileMode.ReadOnly);
    try {
      const damaged = new Error('This backup file is damaged or incomplete.');
      const take = async (n: number) => {
        const bytes = await handle.readBytes(n);
        if (bytes.length !== n) throw damaged;
        return bytes;
      };
      if (!hasMagic(await handle.readBytes(MAGIC.length))) throw new Error('That file is not a Kagzat backup.');
      const backupKey = await deriveKey(password, await take(SALT_BYTES));
      const sealed = async () => take(readLength(await take(4)));
      const list = await sealed();
      const saved: Item[] = await decrypt(backupKey, list).then(
        (plain) => JSON.parse(new TextDecoder().decode(plain)),
        () => { throw new Error('Wrong backup password.'); });

      return await change(async (items) => {
        const have = new Set(items.map((i) => i.id));
        let added = 0;
        for (const item of saved) {
          for (const f of item.files) {
            const record = await sealed();
            if (have.has(item.id)) continue;
            const plain = await decrypt(backupKey, record);
            if (plain.length !== f.size) throw damaged;
            await blobFile(f.id).write(await encrypt(key, plain));
          }
          if (have.has(item.id)) continue;
          items.push(item);
          added++;
        }
        return added;
      });
    } finally {
      handle.close();
    }
  }

  return {
    backup,
    restore,
    list: load,
    create: (kind, data) =>
      change((items) => {
        const item: Item = {
          id: randomUUID(), kind, ownerId: 'local', updatedAt: Date.now(), data,
          files: [], shares: [], canEdit: true, canManage: true,
        };
        items.unshift(item);
        return item;
      }),
    update: (id, data) =>
      change((items) => {
        Object.assign(find(items, id), { data, updatedAt: Date.now() });
      }),
    remove: async (id) => {
      const removed = await change((items) => {
        const item = find(items, id);
        items.splice(items.indexOf(item), 1);
        for (const other of items) if (other.data.vehicleId === id) delete other.data.vehicleId;
        return item;
      });
      for (const f of removed.files) if (blobFile(f.id).exists) blobFile(f.id).delete();
    },
    addFile: (itemId, { name, mime, bytes }) =>
      change(async (items) => {
        const item = find(items, itemId);
        const id = randomUUID();
        await blobFile(id).write(await encrypt(key, bytes));
        item.files.push({ id, name, mime, size: bytes.length });
      }),
    readFile: async (fileId) => decrypt(key, await blobFile(fileId).bytes()),
    removeFile: async (fileId) => {
      await change((items) => {
        for (const item of items) item.files = item.files.filter((f) => f.id !== fileId);
      });
      if (blobFile(fileId).exists) blobFile(fileId).delete();
    },
  };
}
