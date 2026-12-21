export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  fields?: Record<string, string>;
}

async function send<T>(url: string, init: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, init);
    const payload: (T & { error?: string; fields?: Record<string, string> }) | null = await response.json().catch(() => null);
    if (response.ok) return { ok: true, data: payload ?? undefined };
    return { ok: false, error: payload?.error, fields: payload?.fields };
  } catch {
    return { ok: false };
  }
}

export function sendJson<T>(url: string, method: string, body?: unknown): Promise<ApiResult<T>> {
  return send<T>(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function sendForm<T>(url: string, method: string, body: FormData): Promise<ApiResult<T>> {
  return send<T>(url, { method, body });
}
