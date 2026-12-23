/** Turns "192.168.1.10" + "8080" or "https://vault.example.com" into a base URL, or null if unusable. */
export function buildServerUrl(address: string, port: string): string | null {
  let text = address.trim().replace(/\/+$/, '');
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  const match = text.match(/^(https?):\/\/([a-z0-9.-]+)(?::(\d+))?(\/[^?#\s]*)?$/i);
  if (!match) return null;
  const [, scheme, host, ownPort, path = ''] = match;
  const chosen = port.trim() || ownPort || '';
  if (chosen && (!/^\d+$/.test(chosen) || Number(chosen) < 1 || Number(chosen) > 65535)) return null;
  return `${scheme.toLowerCase()}://${host}${chosen ? `:${chosen}` : ''}${path}`;
}

/** True when plain HTTP would send the password across a network you do not control. */
export function isInsecure(url: string): boolean {
  if (url.startsWith('https://')) return false;
  const host = url.replace(/^http:\/\//, '').split(/[:/]/)[0];
  return !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)|\.local$/.test(host);
}
