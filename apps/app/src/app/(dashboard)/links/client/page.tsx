import { mustLoad } from "@/lib/repo-result";
import { auth } from "@/server/auth.server";
import { getClientLink } from "@propsto/data/repos";
import { Card, CardContent } from "@propsto/ui/atoms";
import { publicLinkPath } from "@/lib/public-link-path";
import { CopyMessage, CreateClientLinkButton } from "./copy-message";

export default async function ClientLinkPage(): Promise<React.ReactNode> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const result = await getClientLink(session.user.id);
  const clientLink = mustLoad(result);

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="px-4 lg:px-6">
        <h1 className="text-2xl font-semibold">Ask a client</h1>
        <p className="text-muted-foreground">
          For people outside your company. They sign in to props.to and answer
          one question.
        </p>
      </div>

      <div className="px-4 lg:px-6">
        <Card className="max-w-2xl">
          <CardContent className="pt-6">
            {clientLink ? (
              <CopyMessage publicPath={publicLinkPath(clientLink)} />
            ) : (
              <CreateClientLinkButton />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
