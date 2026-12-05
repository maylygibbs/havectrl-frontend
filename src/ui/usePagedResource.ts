import { useEffect, useMemo, useRef, useState } from 'react';
import { LIST_PAGE_SIZE, apiPage, emptyPage, type PageResult } from '../api';

export function usePagedResource<T = Record<string, unknown>>(
  path: string | null,
  token: string,
  reloadToken = 0,
  pageSize = LIST_PAGE_SIZE,
  extraQuery: Record<string, string> = {},
) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [data, setData] = useState<PageResult<T>>(emptyPage<T>(pageSize));
  const [loading, setLoading] = useState(Boolean(path && token));
  const [seenReload, setSeenReload] = useState(reloadToken);
  if (seenReload !== reloadToken) {
    setSeenReload(reloadToken);
    setLoading(true);
  }
  const extraKey = JSON.stringify(extraQuery);
  const extraKeyRef = useRef(extraKey);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ((prev) => {
        const next = q.trim();
        if (prev !== next) setPage(1);
        return next;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (extraKeyRef.current === extraKey) return;
    extraKeyRef.current = extraKey;
    setPage(1);
    setLoading(true);
    setData(emptyPage<T>(pageSize));
  }, [extraKey, pageSize]);

  useEffect(() => {
    if (!path || !token) return;
    let stop = false;
    setLoading(true);
    apiPage<T>(path, token, page, debouncedQ, pageSize, JSON.parse(extraKey) as Record<string, string>)
      .then((next) => {
        if (!stop) setData(next);
      })
      .catch(() => {
        if (!stop) setData(emptyPage<T>(pageSize));
      })
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, [path, token, page, debouncedQ, pageSize, reloadToken, extraKey]);

  return useMemo(
    () => ({ ...data, q, setQ, setPage, loading }),
    [data, q, loading],
  );
}
