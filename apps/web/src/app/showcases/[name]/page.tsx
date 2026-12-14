import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tokenMatches } from "../token";
import { CresteoShowcase } from "./cresteo";

// A private page per company: never indexed, never linked, and the token never
// leaves in a Referer header
export const metadata: Metadata = {
  title: "Cresteo × props.to",
  description: "A private page.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  openGraph: { images: [] },
};

export default async function ShowcasePage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ name: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}>): Promise<React.ReactElement> {
  const { name } = await params;
  const { token } = await searchParams;
  // Same "not found" for an unknown company, a wrong token and no token set
  if (
    name.toLowerCase() !== "cresteo" ||
    !tokenMatches(token, process.env.SHOWCASE_CRESTEO_TOKEN)
  ) {
    notFound();
  }
  return <CresteoShowcase />;
}
