// Where a signed-in user may be sent after auth: a relative path, this origin,
// or PROPSTO_HOST and any of its subdomains (app, auth, preview deploys).
// Shared by the Auth.js redirect callback and the onboarding flow.
export function isAllowedRedirect(
  url: string,
  baseUrl: string,
  host: string | undefined,
): boolean {
  try {
    // A path must still resolve to this origin: "//evil.com" and "/\evil.com"
    // are parsed by browsers as evil.com
    if (url.startsWith("/")) return new URL(url, baseUrl).origin === baseUrl;
    const { origin, hostname } = new URL(url);
    if (origin === baseUrl) return true;
    // Trimmed like the cookie domain and AUTH_URL: env values arrive padded
    const ours = host?.trim();
    return (
      Boolean(ours) && (hostname === ours || hostname.endsWith(`.${ours}`))
    );
  } catch {
    return false;
  }
}
