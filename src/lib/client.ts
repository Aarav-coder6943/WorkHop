/**
 * Small typed fetch wrapper used by client components.
 * All WorkHop API routes respond with either the JSON payload (2xx) or
 * `{ error: string, details?: unknown }` with a non-2xx status.
 */

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

export async function fetchJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal } = options;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiClientError("Network error — check your connection and try again.", 0);
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed (${response.status})`;
    const details =
      payload && typeof payload === "object" && "details" in payload
        ? (payload as { details?: unknown }).details
        : undefined;
    throw new ApiClientError(message, response.status, details);
  }

  return payload as T;
}

export function postJson<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(path, { method: "POST", body, signal });
}

export function patchJson<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(path, { method: "PATCH", body, signal });
}

export function deleteJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(path, { method: "DELETE", signal });
}

/** Extracts a human-readable message from any thrown value. */
export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof ApiClientError || error instanceof Error) return error.message;
  return fallback;
}
