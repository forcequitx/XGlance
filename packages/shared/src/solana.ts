const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_VALUES = new Map([...BASE58].map((ch, i) => [ch, i]));

/** The base58 alphabet as a regular-expression character class. */
export const BASE58_CLASS = `[${BASE58}]`;

/** Decodes a base58 string to bytes, or returns null when it holds a character outside the alphabet. */
export function decodeBase58(text: string): Uint8Array | null {
  const bytes: number[] = [];
  for (const ch of text) {
    let carry = BASE58_VALUES.get(ch);
    if (carry === undefined) return null;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const ch of text) {
    if (ch !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

/** Bytes as base58 text, the way Solana writes addresses: each leading zero byte as a leading `1`. */
export function encodeBase58(bytes: Uint8Array): string {
  const digits: number[] = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i]! * 256;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let text = digits.reverse().map((digit) => BASE58[digit]).join('');
  for (const byte of bytes) {
    if (byte !== 0) break;
    text = `1${text}`;
  }
  return text;
}

/** True when the text is a base58 string that decodes to exactly 32 bytes, the size of a Solana address. */
export function isSolanaAddress(text: string): boolean {
  if (text.length < 32 || text.length > 44) return false;
  return decodeBase58(text)?.length === 32;
}

/** SOL, USDC and USDT: assets a pool is measured in, because no single token's pool sets their price. */
export const REFERENCE_MINTS: Readonly<Record<string, string>> = {
  So11111111111111111111111111111111111111112: 'SOL',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
};

/** A token address that can be checked: a Solana address other than SOL, USDC and USDT. */
export const isTokenMint = (text: string) => isSolanaAddress(text) && !REFERENCE_MINTS[text];

/** A Solana devnet account on Solscan; saved posts are attestations on devnet. */
export const explorerAddressUrl = (address: string) => `https://solscan.io/account/${encodeURIComponent(address)}?cluster=devnet`;
