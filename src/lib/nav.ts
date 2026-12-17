/** Guards post-login redirect targets against open redirects. */
export function safeNext(value: string | string[] | undefined, fallback = "/map"): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (raw.startsWith("/api/")) return fallback;
  return raw;
}
