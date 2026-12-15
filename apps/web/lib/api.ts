export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const PRACTICE_KEY = 'cma.practiceId';

export function getPracticeId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(PRACTICE_KEY);
}

export function setPracticeId(id: string) {
  window.localStorage.setItem(PRACTICE_KEY, id);
}

/** TODO(auth): attach a real session token instead of relying on an open dev API. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}
