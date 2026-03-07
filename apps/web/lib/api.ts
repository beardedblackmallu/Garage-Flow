const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

type ErrorPayload = {
  message?: string;
  details?: string[];
};

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("garageos_token") : null;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new Error(`Cannot reach API at ${API_BASE}. Check API server, Docker containers, and browser network access.`);
  }

  if (!response.ok) {
    const raw = await response.text();
    let payload: ErrorPayload | null = null;

    if (raw) {
      try {
        payload = JSON.parse(raw) as ErrorPayload;
      } catch {
        payload = null;
      }
    }

    const message = payload?.message || raw || `Request failed (${response.status})`;
    const details = payload?.details?.length ? `: ${payload.details.join("; ")}` : "";
    throw new Error(`${message}${details}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
