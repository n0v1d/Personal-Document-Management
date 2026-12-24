/**
 * Unsaved form contents, held in memory only, so that locking the app does not throw away what was typed.
 * Nothing behind the lock screen can reach them until the vault is opened again.
 */
export const drafts = new Map<string, unknown>();
