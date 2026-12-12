export function widgetTokenValid(request: Request): boolean {
  const expected = process.env.WIDGET_TOKEN;
  if (!expected) return true;
  const url = new URL(request.url);
  const auth = request.headers.get("authorization");
  const given = url.searchParams.get("token") ?? (auth?.startsWith("Bearer ") ? auth.slice(7) : null);
  return given === expected;
}
