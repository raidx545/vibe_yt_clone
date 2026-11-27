export async function send<T>(url: string, method: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    ...(data === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "Something went wrong. Try again.");
  return result as T;
}

export async function copyLink(path?: string) {
  const url = path ? new URL(path, window.location.origin).toString() : window.location.href;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return;
    } catch {
      // The share dialog can expose a manually selectable link.
    }
  }
  throw new Error(url);
}
