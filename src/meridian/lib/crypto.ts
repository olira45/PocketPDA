import type {EncryptedVaultBundle, VaultEntry} from '../types/pda';

const PBKDF2_ITERATIONS = 210000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptVaultEntries(
  entries: VaultEntry[],
  passphrase: string,
): Promise<EncryptedVaultBundle> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(entries));

  const encrypted = await crypto.subtle.encrypt(
    {name: 'AES-GCM', iv: iv as BufferSource},
    key,
    plaintext,
  );

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    updatedAt: Date.now(),
  };
}

export async function decryptVaultEntries(
  bundle: EncryptedVaultBundle,
  passphrase: string,
): Promise<VaultEntry[]> {
  const salt = base64ToBytes(bundle.salt);
  const iv = base64ToBytes(bundle.iv);
  const ciphertext = base64ToBytes(bundle.ciphertext);
  const key = await deriveAesKey(passphrase, salt);

  const decrypted = await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: iv as BufferSource},
    key,
    ciphertext as BufferSource,
  );

  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(decrypted)) as VaultEntry[];
}

export function generateSecurePassword(options: {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%^&*-_=+?';

  let charset = '';
  const guaranteed: string[] = [];

  if (options.uppercase) {
    charset += upper;
    guaranteed.push(upper);
  }
  if (options.lowercase) {
    charset += lower;
    guaranteed.push(lower);
  }
  if (options.numbers) {
    charset += nums;
    guaranteed.push(nums);
  }
  if (options.symbols) {
    charset += syms;
    guaranteed.push(syms);
  }

  if (!charset) {
    charset = lower + nums;
    guaranteed.push(lower, nums);
  }

  const pickChar = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  };

  const result: string[] = [];
  for (const pool of guaranteed) {
    result.push(pickChar(pool));
  }

  while (result.length < options.length) {
    result.push(pickChar(charset));
  }

  // Fisher-Yates shuffle using crypto RNG
  const rand = new Uint32Array(result.length);
  crypto.getRandomValues(rand);
  for (let i = result.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result.join('');
}
