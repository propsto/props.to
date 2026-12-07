import { auth } from "@/server/auth.server";
import { getFeedbackExportForUser, getUser } from "@propsto/data/repos";
import { constServer } from "@propsto/constants/server";
import { toPropsExport } from "@/lib/feedback-export";

// Downloads the signed-in user's own received props. Never anyone else's.
export async function GET(): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }
  const userId = session.user.id;

  const [userResult, feedbackResult] = await Promise.all([
    getUser({ id: userId }),
    getFeedbackExportForUser(userId),
  ]);
  if (!userResult.success || !userResult.data || !feedbackResult.success) {
    return new Response("Could not build the export", { status: 500 });
  }

  const user = userResult.data;
  const now = new Date();
  const body = toPropsExport(
    {
      firstName: user.firstName,
      lastName: user.lastName,
      profileUrl: user.username
        ? `${constServer.PROPSTO_APP_URL}/${user.username}`
        : null,
    },
    feedbackResult.data,
    now,
  );

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="props-export-${now.toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
