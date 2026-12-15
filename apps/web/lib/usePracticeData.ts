'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, getPracticeId } from './api';

/** Fetch `/api/practices/:id{suffix}` for the selected practice. */
export function usePracticeData<T>(suffix: string) {
  const [practiceId, setId] = useState<string | null>(null);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const id = getPracticeId();
    setId(id);
    if (!id) return;
    try {
      setData(await api<T>(`/api/practices/${id}${suffix}`));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [suffix]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { practiceId, data, error, reload };
}

/** Selected practice id, read after mount (avoids SSR/client hydration mismatch). */
export function usePracticeId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => setId(getPracticeId()), []);
  return id;
}
