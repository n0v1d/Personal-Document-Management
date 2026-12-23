export type ItemKind = 'document' | 'vehicle';

export interface DateEntry {
  id: string;
  label: string;
  /** YYYY-MM-DD */
  date: string;
}

export type Compounding = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'simple';

/** A bank fixed deposit. Stored on a document item, so sharing, files and reminders work as for any other. */
export interface Fd {
  principal: number;
  /** Percent per year. */
  rate: number;
  /** YYYY-MM-DD */
  start: string;
  months: number;
  days: number;
  compounding: Compounding;
  autoRenew: boolean;
  /** Renewals that happened before `start`, kept when the terms of a renewed FD are edited. */
  renewals?: number;
}

export interface ItemData {
  fd?: Fd;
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
