import { auth } from "@/server/auth.server";
import { AdviceForm } from "./advice-form";

export default async function AdviceLinkPage(): Promise<React.ReactNode> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="px-4 lg:px-6">
        <h1 className="text-2xl font-semibold">Ask for advice</h1>
        <p className="text-muted-foreground">
          Ask one person or a few for one thing you could do differently.
          Answers are private to you.
        </p>
      </div>

      <div className="px-4 lg:px-6">
        <AdviceForm />
      </div>
    </div>
  );
}
