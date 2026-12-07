import Link from "next/link";
import {
  getDistributionReport,
  getOrganizationFeedbackSettingsData,
  getOrgActivityReport,
  getOrgPropPairs,
} from "@propsto/data/repos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@propsto/ui/atoms/card";
import { cn } from "@propsto/ui/lib/utils";
import { requireOrgAdmin } from "@/server/require-org-admin";
import { MIN_REPORTED_MEMBERS, suppressSmall } from "@/lib/distribution-report";
import { MIN_PAIRS_FOR_STATS, pairStats } from "@/lib/pair-stats";

const PERIODS = [30, 90, 180] as const;
const DEFAULT_DAYS = 90;

function parseDays(value: string | undefined): number {
  const days = Number(value);
  return (PERIODS as readonly number[]).includes(days) ? days : DEFAULT_DAYS;
}

function medianText(value: number | null): string {
  return value === null ? "Not enough data yet (fewer than 5)" : String(value);
}

function CountsTable({
  title,
  rows,
}: {
  title: string;
  rows: {
    key: string;
    name: string;
    members: number;
    withoutProps: number | null;
  }[];
}): React.ReactNode {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Members</th>
            <th className="py-2 font-medium">No props received</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key} className="border-b last:border-0">
              <td className="py-2">{row.name}</td>
              <td className="py-2">{row.members}</td>
              <td className="py-2">
                {row.withoutProps === null
                  ? `Fewer than ${MIN_REPORTED_MEMBERS} members`
                  : row.withoutProps}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function OrgAdminReports({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ days?: string }>;
}): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  // Page-level guard: the layout's notFound does not stop this page from rendering data.
  const { org } = await requireOrgAdmin(orgSlug);
  const days = parseDays((await searchParams).days);

  const since = new Date();
  since.setDate(since.getDate() - days);

  // Pair checks always look back 12 months, whatever period is picked
  const pairsSince = new Date();
  pairsSince.setFullYear(pairsSince.getFullYear() - 1);

  const [reportResult, activityResult, settingsResult] = await Promise.all([
    getDistributionReport(org.id, since),
    getOrgActivityReport(org.id),
    getOrganizationFeedbackSettingsData(org.id),
  ]);
  const report = reportResult.success ? reportResult.data : null;
  const activity = activityResult.success ? activityResult.data : null;

  // Only orgs that declared props may inform reviews get the pair checks
  const reviewUse =
    settingsResult.success && settingsResult.data?.propsInformReviews === true;
  const pairsResult = reviewUse
    ? await getOrgPropPairs(org.id, pairsSince)
    : null;
  const pairs = pairsResult?.success ? pairStats(pairsResult.data) : null;

  const groups = report ? suppressSmall(report.groups) : [];
  // The "No level" row is always there; the table shows once the org has levels
  const levels = report ? suppressSmall(report.levels) : [];
  const hasLevels = levels.length > 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Reports</h2>
        <p className="text-sm text-muted-foreground">
          Where props are not reaching. Counts only: this page never names
          people, and groups or levels with fewer than {MIN_REPORTED_MEMBERS}{" "}
          members are not broken out.
        </p>
      </div>

      <div className="flex gap-2 text-sm">
        {PERIODS.map(period => (
          <Link
            key={period}
            href={`/org/${orgSlug}/admin/reports?days=${period}`}
            aria-current={period === days ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1 hover:border-primary/50",
              period === days && "border-primary font-medium text-primary",
            )}
          >
            {period} days
          </Link>
        ))}
      </div>

      {activity && (
        <Card data-testid="activity-report">
          <CardHeader>
            <CardTitle className="text-base">Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Members who gave props in the last 30 days:{" "}
              {activity.givers30.gave} of {activity.givers30.members}
            </p>
            <p>
              Median days from joining to first props given:{" "}
              {medianText(activity.daysToFirstGiven.median)} (based on{" "}
              {activity.daysToFirstGiven.basedOn} members)
            </p>
            <p>
              Median distinct givers per recipient, last 90 days:{" "}
              {medianText(activity.giversPerRecipient90.median)} (based on{" "}
              {activity.giversPerRecipient90.basedOn} recipients)
            </p>
            <p className="pt-2 text-xs text-muted-foreground">
              Anonymous props store no giver and are not counted. These are
              counts of activity, not a score for any person.
            </p>
          </CardContent>
        </Card>
      )}

      {pairs && (
        <Card data-testid="review-audit">
          <CardHeader>
            <CardTitle className="text-base">Review-use checks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Your organization has declared that props may inform reviews.
              These checks show whether a few pairs trade most of the props.
            </p>
            {pairs.pairs < MIN_PAIRS_FOR_STATS ? (
              <p className="text-muted-foreground">
                Not enough props yet to show pair patterns (fewer than{" "}
                {MIN_PAIRS_FOR_STATS} pairs).
              </p>
            ) : (
              <>
                <p>Pairs of people who exchanged props: {pairs.pairs}</p>
                <p>
                  Exchanged once: {pairs.oncePct}% · three or more times:{" "}
                  {pairs.threePlusPct}% · in both directions:{" "}
                  {pairs.reciprocalPct}%
                </p>
                <p className="pt-2 text-xs text-muted-foreground">
                  For rough comparison, one published study of a single company
                  found 80.4% of pairs exchanged once and 5% three or more times
                  (Spiro et al. 2016). It is a reference point, not a target.
                </p>
              </>
            )}
            <p className="pt-2 text-xs text-muted-foreground">
              Last 12 months. Anonymous props store no giver and are not
              counted.
            </p>
          </CardContent>
        </Card>
      )}

      {!report ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            The report could not be loaded. Try again later.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Members with no props received in the last {days} days
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-sm">
                All members: {report.total.withoutProps} of{" "}
                {report.total.members}
              </p>
              {groups.length > 0 && (
                <CountsTable
                  title="By group"
                  rows={groups.map(g => ({ ...g, key: g.id }))}
                />
              )}
              {hasLevels && (
                <CountsTable
                  title="By level"
                  rows={levels.map(l => ({ ...l, key: l.id ?? "none" }))}
                />
              )}
            </CardContent>
          </Card>

          {report.activeValues > 0 && (
            <Card data-testid="untagged-values">
              <CardHeader>
                <CardTitle className="text-base">
                  Values not tagged in the last {days} days
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.untaggedValues.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Every value was tagged at least once.
                  </p>
                ) : (
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {report.untaggedValues.map(value => (
                      <li key={value.id}>{value.name}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
