"use client";

import { Analytics as VercelAnalytics } from "@vercel/analytics/react";

// A showcase link carries its token in the URL, so visits to those pages are
// never reported
export function reportable<T extends { url: string }>(event: T): T | null {
  const { pathname } = new URL(event.url, "https://props.to");
  return /^\/showcases(?:\/|$)/i.test(pathname) ? null : event;
}

export function Analytics(): React.ReactElement {
  return <VercelAnalytics beforeSend={reportable} />;
}
