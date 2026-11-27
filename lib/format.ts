export function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const tail = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${tail}` : `${minutes}:${tail}`;
}

export function number(value: number) {
  return Intl.NumberFormat("en-US", { notation: value >= 1000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}

export function ago(value: string | Date, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - new Date(value).getTime()) / 86_400_000));
  const parts: [number, string][] = [[365, "year"], [30, "month"], [7, "week"], [1, "day"]];
  for (const [unit, label] of parts) {
    if (days >= unit) {
      const count = Math.floor(days / unit);
      return `${count} ${label}${count === 1 ? "" : "s"} ago`;
    }
  }
  return "Today";
}

export function initials(value?: string | null) {
  return value?.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase() || "S";
}

export function internalPath(value?: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\x00-\x20\x7f]/.test(value)) return "/";
  const base = "https://streamtube.invalid";
  const path = URL.parse(value, base);
  return path?.origin === base && !path.pathname.startsWith("//") ? path.pathname + path.search + path.hash : "/";
}
