import { cached } from './session-cache';
import { isLogoUrl } from './token-logo';

const LOGO_TTL_S = 86_400;
const LOGO_TIMEOUT_MS = 5_000;
const MAX_LOGO_BYTES = 256 * 1024;

/** Base64 in chunks, so large byte arrays never overflow the argument limit of `String.fromCharCode`. */
function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** A token logo as a data URL, or null when it is not an image from a logo origin under the size limit; a failed request throws, so it is not cached. */
async function fetchLogo(url: string): Promise<string | null> {
  if (!isLogoUrl(url)) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(LOGO_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`logo host answered ${res.status}`);
  const type = res.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
  const tooLarge = Number(res.headers.get('content-length')) > MAX_LOGO_BYTES;
  /** `res.url` is the address after any redirect, which must be a logo origin too. SVG is accepted with the other image types:
  the result is only used as an `<img>` source, where an SVG's scripts do not run. */
  if (!isLogoUrl(res.url) || !type.startsWith('image/') || tooLarge) {
    void res.body?.cancel();
    return null;
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.length && bytes.length <= MAX_LOGO_BYTES ? `data:${type};base64,${toBase64(bytes)}` : null;
}

/** X's page policy blocks images from other hosts but allows data URLs, so logos shown on X are inlined here. */
export function getInlineLogo(url: string): Promise<string | null> {
  return cached(`logo:${url}`, LOGO_TTL_S, () => fetchLogo(url)).catch(() => null);
}
