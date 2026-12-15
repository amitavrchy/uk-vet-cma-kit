export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string[]) {
    super(message);
  }
}

/** Calls the API with the httpOnly session cookie. 401 → the shell redirects to /login. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    credentials: 'include',
    headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    let details: string[] | undefined;
    try {
      const j = await res.json();
      msg = j.error ?? msg;
      details = j.details;
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && typeof window !== 'undefined') window.dispatchEvent(new Event('cma:unauthorised'));
    throw new ApiError(res.status, msg, details);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Download URL for authenticated file endpoints (cookie is sent by the browser). */
export const fileUrl = (path: string) => `${API_URL}${path}`;

/** Fetch a protected file with the cookie and save it (so 401s surface as errors, not blank tabs). */
export async function downloadFile(path: string, filename: string, open = false) {
  const res = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  if (!res.ok) throw new ApiError(res.status, `Download failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (open) window.open(url, '_blank');
  else {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
