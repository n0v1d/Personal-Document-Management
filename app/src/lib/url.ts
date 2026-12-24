/** Turns "vault.example.com" + "8443" into an HTTPS base URL, or null if unusable. Plain HTTP is refused. */
export function buildServerUrl(address: string, port: string): string | null {
  let text = address.trim().replace(/\/+$/, '');
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  const match = text.match(/^https:\/\/([a-z0-9.-]+)(?::(\d+))?(\/[^?#\s]*)?$/i);
  if (!match) return null;
  const [, host, ownPort, path = ''] = match;
  const chosen = port.trim() || ownPort || '';
  if (chosen && (!/^\d+$/.test(chosen) || Number(chosen) < 1 || Number(chosen) > 65535)) return null;
  return `https://${host}${chosen ? `:${chosen}` : ''}${path}`;
}
