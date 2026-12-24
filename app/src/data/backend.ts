import type { Item, ItemData, ItemKind } from '../lib/types';

export interface NewFile {
  name: string;
  mime: string;
  bytes: Uint8Array;
}

/** Everything the screens need. Implemented once for on-phone storage and once for a server. */
export interface Backend {
  list(): Promise<Item[]>;
  create(kind: ItemKind, data: ItemData): Promise<Item>;
  update(id: string, data: ItemData): Promise<void>;
  remove(id: string): Promise<void>;
  addFile(itemId: string, file: NewFile): Promise<void>;
  readFile(fileId: string): Promise<Uint8Array>;
  removeFile(fileId: string): Promise<void>;
}
