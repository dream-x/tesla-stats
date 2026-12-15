import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

export function widgetTokenValid(request: Request): boolean {
  const expected = process.env.WIDGET_TOKEN;
  if (!expected) return true;
  const url = new URL(request.url);
  const auth = request.headers.get("authorization");
  const given = url.searchParams.get("token") ?? (auth?.startsWith("Bearer ") ? auth.slice(7) : null);
  // Hashing gives equal-length buffers, so the comparison time does not reveal the token.
  return given != null && timingSafeEqual(digest(given), digest(expected));
}
