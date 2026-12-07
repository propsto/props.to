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

/**
 * Approved, non-anonymous props received, capped at the goal. Pages until the
 * goal is met or the rows run out, so anonymous rows never hide named ones.
 */
export async function countNamedProps(userId: string): Promise<number> {
  let count = 0;
  for (let skip = 0; count < GOAL; skip += PAGE) {
    const result = await getFeedbackForUser(userId, {
      status: ["APPROVED"],
      skip,
      take: PAGE,
    });
    if (!result.success) break;
    const { feedbacks, total } = result.data;
    count += feedbacks.filter(f => f.visibility !== "ANONYMOUS").length;
    if (feedbacks.length === 0 || skip + feedbacks.length >= total) break;
  }
  return Math.min(count, GOAL);
}

/**
 * Whether a link can still take a named prop: not expired, not full, and
 * neither its type nor its visibility forces anonymous responses.
 */
export function isUsableLink(
  link: FeedbackLinkWithRelations,
  now: Date = new Date(),
): boolean {
  return (
    link.feedbackType !== "ANONYMOUS" &&
    link.visibility !== "ANONYMOUS" &&
    !(link.expiresAt && new Date(link.expiresAt) < now) &&
    !(link.maxResponses && link.responseCount >= link.maxResponses)
  );
}

/** Newest active personal link that can take a named prop, paging through all of them. */
export async function usablePersonalLink(
  userId: string,
  now: Date = new Date(),
): Promise<FeedbackLinkWithRelations | undefined> {
  for (let skip = 0; ; skip += PAGE) {
    const result = await getUserFeedbackLinks(userId, {
      organizationId: null,
      isActive: true,
      skip,
      take: PAGE,
    });
    if (!result.success) return undefined;
    const { links, total } = result.data;
    const link = links.find(l => isUsableLink(l, now));
    if (link) return link;
    if (links.length === 0 || skip + links.length >= total) return undefined;
  }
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
  const [received, link] = await Promise.all([
    countNamedProps(userId),
    usablePersonalLink(userId),
  ]);
  if (received >= GOAL) return null;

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
