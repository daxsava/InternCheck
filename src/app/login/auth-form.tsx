"use client";

import { useActionState } from "react";
import { type AuthState, signIn, signInWithGoogle } from "./actions";

export function AuthForm({ next, domains }: { next: string; domains: string[] }) {
  const [google, googleAction, googlePending] = useActionState<AuthState, FormData>(signInWithGoogle, {});
  return (
    <>
      <h1 className="poster text-5xl">Sign in</h1>
      <p className="mt-2 text-muted">
        {domains.length > 0 ? (
          <>
            Use your college Google account, ending in <strong className="text-ink">@{domains.join(" or @")}</strong>
          </>
        ) : (
          "Student sign-in isn't open yet."
        )}
      </p>
      <form action={googleAction} className="mt-6 space-y-4">
        <Problem message={google.message} />
        <input type="hidden" name="next" value={next} />
        <button className="button-quiet flex w-full items-center justify-center gap-3" disabled={googlePending || domains.length === 0}>
          <GoogleLogo />
          {googlePending ? "Opening Google…" : "Continue with Google"}
        </button>
      </form>
      <DemoSignIn next={next} />
    </>
  );
}

function DemoSignIn({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <details className="mt-8 border-t border-line pt-3">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand">Use a demo account</summary>
      <form action={action} noValidate className="mt-2 space-y-5">
        <Problem message={state.message} />
        <input type="hidden" name="next" value={next} />
        <TextField label="Demo email" name="email" type="email" autoComplete="username" error={state.errors?.email?.[0]} defaultValue={state.email} />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" error={state.errors?.password?.[0]} />
        <button className="button w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </details>
  );
}

function Problem({ message }: { message?: string }) {
  return <div role="alert">{message && <p className="rounded-xl bg-danger-soft p-4 text-danger">{message}</p>}</div>;
}

function TextField({ label, name, error, ...input }: { label: string; name: string; error?: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      <input {...input} id={name} name={name} required aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} className="field" />
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
