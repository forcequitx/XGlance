import { useEffect, useState } from 'preact/hooks';

import { profilePhoto } from '../lib/profiles';

/** The author's current profile photo, turning in once it has loaded; their name's first letter until then, or when X has none. */
export function Avatar({ handle, name }: { handle: string; name: string }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let current = true;
    void profilePhoto(handle).then((url) => current && setPhoto(url));
    return () => {
      current = false;
    };
  }, [handle]);

  return (
    <span class={`avatar ${loaded ? 'loaded' : ''}`} aria-hidden="true">
      {Array.from(name)[0]?.toUpperCase() ?? '?'}
      {photo && <img src={photo} alt="" referrerpolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => setPhoto(null)} />}
    </span>
  );
}
