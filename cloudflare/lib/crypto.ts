/**
 * HKDF-SHA256 implementation for key derivation
 * Replaces single AES-GCM key for OAuth tokens without rotation overhead
 * 
 * Usage:
 *   const salt = new TextEncoder().encode('context');
 *   const masterKey = new TextEncoder().encode(env.SECRET_KEY);
 *   const derivedKey = await hkdfDerive(masterKey, salt, 'token', 32);
 */

const encoder = new TextEncoder();

export async function hkdfDerive(
  ikm: Uint8Array | ArrayBuffer,
  salt: Uint8Array | ArrayBuffer,
  info: string,
  outputLength: number = 32
): Promise<Uint8Array> {
  const ikmArray = ikm instanceof ArrayBuffer ? new Uint8Array(ikm) : ikm;
  const saltArray = salt instanceof ArrayBuffer ? new Uint8Array(salt) : salt;
  const infoEncoded = encoder.encode(info);
  
  // Use Crypto API's subtle.digest for HMAC-SHA256
  const prk = await crypto.subtle.importKey(
    'raw',
    ikmArray,
    'HKDF',
    false,
    ['deriveKey']
  );
  
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltArray,
      info: infoEncoded,
    },
    prk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  
  const raw = await crypto.subtle.exportKey('raw', key);
  return new Uint8Array(raw.slice(0, outputLength));
}

export async function hkdfExtract(
  ikm: Uint8Array | ArrayBuffer,
  salt: Uint8Array | ArrayBuffer
): Promise<CryptoKey> {
  const ikmArray = ikm instanceof ArrayBuffer ? new Uint8Array(ikm) : ikm;
  const saltArray = salt instanceof ArrayBuffer ? new Uint8Array(salt) : salt;
  
  return await crypto.subtle.importKey(
    'raw',
    ikmArray,
    { name: 'HKDF', hash: 'SHA-256' },
    false,
    ['deriveKey', 'deriveBits']
  );
}

export function sha256(data: string | ArrayBuffer): Promise<ArrayBuffer> {
  const dataBuffer = typeof data === 'string' 
    ? encoder.encode(data) 
    : new Uint8Array(data);
  return crypto.subtle.digest('SHA-256', dataBuffer);
}