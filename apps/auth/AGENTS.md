# apps/auth

Sign-in, invites and onboarding. The shared Auth.js configuration is in `packages/auth`.

- next-auth v5 server `signIn` and `signOut` take `redirectTo`. The v4 `callbackUrl` option is ignored without an error.
- With `redirect: false` a failed `signIn` returns a URL containing `error=`, it does not throw.
- Check a redirect target from the request with `isAllowedRedirect` (`packages/auth/callback-url.ts`), and carry it through every step, so an invite or a feedback link survives sign-in and onboarding.
- Never say whether an account exists. An unknown email and a wrong password get the same answer.
- The onboarding actions in `src/server/welcome-stepper-action.ts` take the user from the session, never from the client.
- People can sign in with a verified personal email: comparing only the primary email locks them out.
- Tokens stay out of URLs sent to other services, emails other than their own, and logs.
- `useResetableActionState` clears a result after a few seconds unless it has a `button` field.
- `@simplewebauthn/*` looks unused but is not: Auth.js loads it for passkey sign-in (`packages/auth/server.ts`).
