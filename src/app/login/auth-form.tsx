"use client";

import { useActionState, useState } from "react";
import { BRANCHES } from "@/lib/auth-rules";
import { type AuthState, signIn, signUp } from "./actions";

export function AuthForm({ next, domains, startWithSignUp }: { next: string; domains: string[]; startWithSignUp: boolean }) {
  const [isSignUp, setIsSignUp] = useState(startWithSignUp);
  return (
    <>
      <h1 className="text-3xl font-bold">{isSignUp ? "Create your account" : "Sign in"}</h1>
      <p className="mt-2 text-muted">
        {isSignUp ? "New here? Use your college email." : "Sign in to browse, post and check internships."}
      </p>
      {isSignUp ? <SignUpForm domains={domains} /> : <SignInForm next={next} />}
      <p className="mt-6 border-t border-line pt-5">
        {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
        <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="cursor-pointer py-2 font-semibold text-brand underline">
          {isSignUp ? "Sign in" : "Create one"}
        </button>
      </p>
    </>
  );
}

function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <form action={action} noValidate className="mt-6 space-y-5">
      <Problem message={state.message} />
      <input type="hidden" name="next" value={next} />
      <TextField label="Email" name="email" type="email" autoComplete="email" state={state} />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" state={state} />
      <button className="button w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function SignUpForm({ domains }: { domains: string[] }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  if (state.sentTo) {
    return (
      <div role="status" className="mt-6 rounded-lg bg-brand-soft p-5">
        <h2 className="font-semibold">Check your email</h2>
        <p className="mt-1">
          If <strong className="break-all">{state.sentTo}</strong> is new here, we&apos;ve sent it a link. Open it in this browser to finish signing up.
        </p>
      </div>
    );
  }
  return (
    <form action={action} noValidate className="mt-6 space-y-5">
      <Problem message={state.message} />
      <TextField label="Full name" name="name" autoComplete="name" state={state} />
      <TextField label="College email" name="email" type="email" autoComplete="email" state={state} hint={domains.length ? `Ends in @${domains.join(" or @")}` : undefined} />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" state={state} hint="At least 8 characters" />
      <SelectField label="Branch" name="branch" options={BRANCHES} state={state} />
      <SelectField label="Year" name="year" options={["1", "2", "3", "4", "5"]} state={state} />
      <button className="button w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

function Problem({ message }: { message?: string }) {
  return (
    <div role="alert">{message && <p className="rounded-lg bg-danger-soft p-4 text-danger">{message}</p>}</div>
  );
}

function describe(name: string, state: AuthState, hint?: string) {
  const error = state.errors?.[name]?.[0];
  const described = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return { error, props: { id: name, name, required: true, "aria-invalid": error ? true : undefined, "aria-describedby": described || undefined } };
}

function FieldFrame({ label, name, hint, error, children }: { label: string; name: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function TextField({ label, name, type = "text", autoComplete, hint, state }: { label: string; name: string; type?: string; autoComplete: string; hint?: string; state: AuthState }) {
  const { error, props } = describe(name, state, hint);
  return (
    <FieldFrame label={label} name={name} hint={hint} error={error}>
      <input {...props} type={type} autoComplete={autoComplete} defaultValue={type === "password" ? undefined : state.values?.[name]} className="field" />
    </FieldFrame>
  );
}

function SelectField({ label, name, options, state }: { label: string; name: string; options: readonly string[]; state: AuthState }) {
  const { error, props } = describe(name, state);
  return (
    <FieldFrame label={label} name={name} error={error}>
      <select key={state.values?.[name]} {...props} defaultValue={state.values?.[name] ?? ""} className="field">
        <option value="" disabled>
          Choose one
        </option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </FieldFrame>
  );
}
