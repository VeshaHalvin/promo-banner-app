import { useEffect, useState } from 'react';

// Creates an object URL for a Blob and revokes it on change/unmount, avoiding
// the leak of calling URL.createObjectURL inline in render.
export function useObjectUrl(blob: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
