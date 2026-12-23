export type ItemKind = 'document' | 'vehicle';

export interface DateEntry {
  id: string;
  label: string;
  /** YYYY-MM-DD */
  date: string;
}

export interface ItemData {
  title: string;
  category: string;
  /** Document number or vehicle registration number. */
  number?: string;
  notes?: string;
  vehicleId?: string;
  dates: DateEntry[];
  ocrText?: string;
}

export interface FileInfo {
  id: string;
  name: string;
  mime: string;
  size: number;
}

export interface Share {
  /** A user id, or '*' for the whole family. */
  userId: string;
  permission: 'view' | 'edit';
}

export interface Item {
  id: string;
  kind: ItemKind;
  ownerId: string;
  updatedAt: number;
  data: ItemData;
  files: FileInfo[];
  shares: Share[];
  canEdit: boolean;
  canManage: boolean;
}

export interface User {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'member';
  disabled: boolean;
}
