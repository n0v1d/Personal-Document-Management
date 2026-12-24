/**
 * A backup file is: magic | 32-byte salt | records. Each record is a 4-byte length and that many encrypted bytes.
 * The first record is the list of items; then comes one record per attached file, in the order the list names them.
 */
export const MAGIC = new TextEncoder().encode('KAGZAT1\n');
export const SALT_BYTES = 32;

export function lengthBytes(length: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, length);
  return out;
}

export const readLength = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0);

export const hasMagic = (bytes: Uint8Array) => bytes.length === MAGIC.length && MAGIC.every((b, i) => bytes[i] === b);
