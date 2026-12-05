import { useEffect, useState } from 'react';
import { fetchStoredFileBlob } from '../../api';
import { Locale, t } from '../../i18n/catalog';

export function PdfFrame({
  fileId,
  token,
  page,
  locale,
}: {
  fileId: string;
  token: string;
  page?: number;
  locale: Locale;
}) {
  const copy = t(locale);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let revoke: string | null = null;
    let cancelled = false;
    setError('');
    setUrl(null);
    void fetchStoredFileBlob(fileId, token)
      .then(({ url: next }) => {
        if (cancelled) {
          URL.revokeObjectURL(next);
          return;
        }
        revoke = next;
        setUrl(next);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Request failed');
      });
    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [fileId, token]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!url) return <p className="status">{copy.files.loadingPreview}</p>;
  const src = page && page > 1 ? `${url}#page=${page}` : url;
  return <iframe className="lib-pdf" title={copy.tabs.libReader} src={src} />;
}
