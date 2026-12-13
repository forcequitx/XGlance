import { FXTWITTER_PROFILE_URL } from './config';

const TIMEOUT_MS = 8000;
/** X serves profile photos from this host; a photo URL anywhere else in FxTwitter's answer is ignored. */
const PHOTO_ORIGIN = 'https://pbs.twimg.com/';

const photos = new Map<string, Promise<string | null>>();

/** An author's current profile photo, asked of FxTwitter once per handle for the whole page; null when the account is gone, when
FxTwitter does not answer, or when its answer is not a photo on X's image server. */
export function profilePhoto(handle: string): Promise<string | null> {
  const key = handle.toLowerCase();
  let photo = photos.get(key);
  if (!photo) {
    photo = fetchPhoto(handle);
    photos.set(key, photo);
  }
  return photo;
}

async function fetchPhoto(handle: string): Promise<string | null> {
  try {
    const res = await fetch(`${FXTWITTER_PROFILE_URL}${encodeURIComponent(handle)}`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(TIMEOUT_MS) });
    /** FxTwitter mirrors X's answer in the body's `code`, which can differ from the HTTP status. */
    const body = (await res.json()) as { code?: unknown; user?: { avatar_url?: unknown } | null } | null;
    const url = body?.code === 200 && typeof body.user?.avatar_url === 'string' ? body.user.avatar_url : null;
    /** `_normal` is X's 48-pixel size; `_200x200` stays sharp at the card's size on dense screens. */
    return url?.startsWith(PHOTO_ORIGIN) ? url.replace('_normal.', '_200x200.') : null;
  } catch {
    /** No photo: the avatar keeps the author's first letter. */
    return null;
  }
}
