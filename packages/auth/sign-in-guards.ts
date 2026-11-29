// True when no allow-list is configured or the Google hosted domain is on it
export function isHostedDomainAllowed(
  hostedDomain: string | undefined,
  allowList = "",
): boolean {
  const allowed = allowList
    .split(",")
    .map(d => d.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return Boolean(hostedDomain && allowed.includes(hostedDomain.toLowerCase()));
}

// In-app browsers (Slack, Facebook, LinkedIn...) that Google blocks with disallowed_useragent.
// ponytail: user-agent heuristic, extend the list when a new app shows up in support
const inAppBrowser =
  /Slack|FBAN|FBAV|Instagram|LinkedInApp|Line\/|MicroMessenger|Twitter|; wv\)/i;
// iOS WKWebView: WebKit without the Safari token (Safari, Chrome and Firefox on iOS all send it).
// Three plain tests instead of one regex with `.*` and a lookahead, which backtracks polynomially.
function isIosWebView(userAgent: string): boolean {
  return (
    /iPhone|iPad|iPod/i.test(userAgent) &&
    /AppleWebKit/i.test(userAgent) &&
    !/Safari/i.test(userAgent)
  );
}

export function isEmbeddedWebView(userAgent = ""): boolean {
  return inAppBrowser.test(userAgent) || isIosWebView(userAgent);
}
