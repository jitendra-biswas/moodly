export function isSameOriginRequest(request) {
  const origin = request.headers.get("origin");
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();

  try {
    const parsedOrigin = new URL(origin);
    return Boolean(host)
      && ["http:", "https:"].includes(parsedOrigin.protocol)
      && parsedOrigin.host.toLowerCase() === host;
  } catch {
    return false;
  }
}
