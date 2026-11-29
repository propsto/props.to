import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { constServer } from "@propsto/constants/server";
import { isAllowedRedirect } from "@propsto/auth/callback-url";
import { isEmbeddedWebView } from "@propsto/auth/sign-in-guards";
import { auth } from "@propsto/auth/server";
import { SigninForm } from "@components/signin-form";
import { canUserMoveOn } from "@propsto/auth/post-auth-check";

export default async function SigninPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | undefined>>;
}>): Promise<React.ReactElement> {
  const [session, params, requestHeaders] = await Promise.all([
    auth(),
    searchParams,
    headers(),
  ]);
  const callbackUrl =
    params.callbackUrl &&
    isAllowedRedirect(
      params.callbackUrl,
      constServer.AUTH_URL,
      constServer.PROPSTO_HOST,
    )
      ? params.callbackUrl
      : undefined;

  if (session?.user) {
    if (canUserMoveOn(session.user)) {
      return redirect(callbackUrl ?? constServer.PROPSTO_APP_URL);
    }
    const queryString = new URLSearchParams(
      params as Record<string, string>,
    ).toString();
    const redirectTo = queryString ? `/welcome?${queryString}` : "/welcome";
    redirect(redirectTo);
  }

  return (
    <div className="mx-auto text-center flex flex-col justify-center space-y-4 w-80 h-full">
      <div className="flex flex-col space-y-2 text-center">
        <h1>Get Started</h1>
        <p className="text-sm text-muted-foreground">
          Enter your email address to get a link to sign in or sign up
        </p>
      </div>
      {isEmbeddedWebView(requestHeaders.get("user-agent") ?? "") ? (
        <p
          role="alert"
          className="rounded-md border p-3 text-sm text-muted-foreground"
        >
          You&apos;re in an in-app browser, where Google sign-in is blocked.
          Open this page in Safari, Chrome or your default browser to continue.
        </p>
      ) : null}
      <SigninForm callbackUrl={callbackUrl} />
    </div>
  );
}
