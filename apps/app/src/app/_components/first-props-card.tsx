import Link from "next/link";
import { constServer } from "@propsto/constants/server";
import { getFeedbackForUser, getUserFeedbackLinks } from "@propsto/data/repos";
import type { FeedbackLinkWithRelations } from "@propsto/data/repos/feedback-link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { Button } from "@propsto/ui/atoms/button";
import { Progress } from "@propsto/ui/atoms/progress";
import { publicLinkPath } from "@/lib/public-link-path";
import { FirstPropsCopyButton } from "./first-props-copy-button";

const GOAL = 3;
const PAGE = 20;
const MAX_PAGES = 5;

/**
 * Approved, non-anonymous props received, capped at the goal. Anonymous rows
 * are skipped page by page so they never hide named ones behind the limit.
 */
export async function countNamedProps(userId: string): Promise<number> {
  let count = 0;
  for (let page = 0; page < MAX_PAGES && count < GOAL; page++) {
    const result = await getFeedbackForUser(userId, {
      status: ["APPROVED"],
      skip: page * PAGE,
      take: PAGE,
    });
    if (!result.success) break;
    const { feedbacks, total } = result.data;
    count += feedbacks.filter(f => f.visibility !== "ANONYMOUS").length;
    if (feedbacks.length === 0 || page * PAGE + feedbacks.length >= total)
      break;
  }
  return Math.min(count, GOAL);
}

/** First personal link that can still take a named prop: not expired, not full, not anonymous. */
export function usablePersonalLink(
  links: FeedbackLinkWithRelations[],
  now: Date = new Date(),
): FeedbackLinkWithRelations | undefined {
  return links.find(
    link =>
      link.feedbackType !== "ANONYMOUS" &&
      !(link.expiresAt && new Date(link.expiresAt) < now) &&
      !(link.maxResponses && link.responseCount >= link.maxResponses),
  );
}

interface FirstPropsCardProps {
  userId: string;
}

/**
 * Helps a new user ask for their first three specific props.
 * Renders nothing once three approved, non-anonymous props are received.
 * Wrap with Suspense for streaming.
 */
export async function FirstPropsCard({
  userId,
}: FirstPropsCardProps): Promise<React.JSX.Element | null> {
  // No `take`: every active personal link is checked, not just the newest page
  const [received, linksResult] = await Promise.all([
    countNamedProps(userId),
    getUserFeedbackLinks(userId, { organizationId: null, isActive: true }),
  ]);
  if (received >= GOAL) return null;

  const link = linksResult.success
    ? usablePersonalLink(linksResult.data.links)
    : undefined;
  const url = link
    ? new URL(publicLinkPath(link), constServer.PROPSTO_APP_URL).href
    : null;
  const request = `Hi, I'm collecting short notes on work we did together. Could you write two or three sentences about one specific thing I did and what it changed for you? It takes two minutes: ${url ?? ""}`;

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-lg">
              Get your first three props
            </CardTitle>
            <span className="text-sm text-muted-foreground">
              {received} of {GOAL}
            </span>
          </div>
          <Progress value={(received / GOAL) * 100} className="h-2" />
          <CardDescription>
            Three specific notes from people you worked with are worth more than
            a long list. Ask people who saw the work up close: a colleague, a
            lead, a client.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {url ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-md bg-muted px-3 py-2 text-xs">
                <code className="break-all text-muted-foreground">{url}</code>
              </div>
              <div className="flex flex-wrap gap-2">
                <FirstPropsCopyButton text={url} label="Copy link" />
                <FirstPropsCopyButton text={request} label="Copy request" />
              </div>
            </div>
          ) : (
            <Button asChild>
              <Link href="/links/new">Create your props link</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
