import { useEffect, useState } from 'react';
import { fetchStoredFileBlob } from '../api';

const FEMALE_FIRST = new Set([
  'ana',
  'beatriz',
  'carmen',
  'clara',
  'daniela',
  'diana',
  'elena',
  'florencia',
  'gabriela',
  'helena',
  'ines',
  'julia',
  'lucia',
  'marina',
  'nora',
  'paula',
  'sara',
  'valeria',
]);

function foldedFirstName(fullName: string) {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  return first.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function demoPortraitSrc(fullName: string) {
  return FEMALE_FIRST.has(foldedFirstName(fullName)) ? '/crew-demo/female.jpg' : '/crew-demo/male.jpg';
}

function useStoredImage(fileId: string | null | undefined, token: string | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!fileId || !token) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    fetchStoredFileBlob(fileId, token)
      .then((stored) => {
        if (cancelled) {
          URL.revokeObjectURL(stored.url);
          return;
        }
        objectUrl = stored.url;
        setUrl(stored.url);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId, token]);
  return url;
}

type Props = {
  name: string;
  large?: boolean;
  photoId?: string | null;
  token?: string;
};

export function PersonAvatar({ name, large, photoId, token }: Props) {
  const stored = useStoredImage(photoId, token);
  return (
    <img
      className={large ? 'crew-avatar crew-avatar-lg' : 'crew-avatar'}
      src={stored ?? demoPortraitSrc(name)}
      alt=""
      loading="lazy"
      aria-hidden="true"
    />
  );
}
