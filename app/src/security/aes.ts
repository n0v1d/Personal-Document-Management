import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';

/** AES-256-GCM using the platform's native implementation. Output is iv | ciphertext | tag. */
export async function encrypt(key: Uint8Array, plain: Uint8Array): Promise<Uint8Array> {
  const sealed = await aesEncryptAsync(plain, await AESEncryptionKey.import(key));
  return sealed.combined();
}

export async function decrypt(key: Uint8Array, blob: Uint8Array): Promise<Uint8Array> {
  return aesDecryptAsync(AESSealedData.fromCombined(blob), await AESEncryptionKey.import(key)) as Promise<Uint8Array>;
}
