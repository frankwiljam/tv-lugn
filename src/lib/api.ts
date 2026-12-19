export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    signal,
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "X-TV-Control": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Kunde inte nå servern.");
  }
  return result;
}
