import { mustLoad } from "@/lib/repo-result";
import { getFeedbackStats } from "./cached-queries";
import { FeedbackStatsCards } from "./feedback-stats-cards";

interface FeedbackStatsProps {
  userId: string;
}

/**
 * Async server component that fetches stats.
 * Wrap with Suspense for streaming.
 */
export async function FeedbackStats({
  userId,
}: FeedbackStatsProps): Promise<React.JSX.Element> {
  const statsResult = await getFeedbackStats(userId);
  const data = mustLoad(statsResult);
  const stats = {
    received: data.received,
    sent: data.sent,
    pending: data.pendingModeration,
    recentCount: data.recentCount,
    activeLinks: data.activeLinks,
  };

  return <FeedbackStatsCards stats={stats} />;
}
