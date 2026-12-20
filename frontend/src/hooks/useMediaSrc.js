import { useEffect, useState } from 'react';
import { assetUrl, isNativeApp } from '../utils/assetUrl';

export default function useMediaSrc(src) {
  const resolved = assetUrl(src);
  const [out, setOut] = useState(resolved);

  useEffect(() => {
    setOut(resolved);
    if (!resolved || !isNativeApp()) return undefined;
    if (/^(data:|blob:)/i.test(resolved)) return undefined;

    let objectUrl;
    let cancelled = false;
    fetch(resolved)
      .then((res) => {
        if (!res.ok) throw new Error('image fetch failed');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setOut(objectUrl);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [resolved]);

  return out || resolved;
}
