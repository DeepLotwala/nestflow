"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signupAction, type AuthFormState } from "@/lib/auth/actions";
import { FormField } from "@/components/ui/form-field";

const initialState: AuthFormState = {
  status: "idle",
};

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(
    signupAction,
    initialState
  );

  if (state.status === "confirm_email") {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="rounded-[10px] border border-[var(--success)] bg-[var(--success-soft)] px-4 py-3 text-sm text-[var(--success)]"
        >
          {state.message}
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-base font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {state.message}
        </div>
      )}

      <FormField
        id="signup-full-name"
        name="fullName"
        type="text"
        label="Full name"
        autoComplete="name"
        required
        error={state.fieldErrors?.fullName}
      />

      <FormField
        id="signup-team-name"
        name="teamName"
        type="text"
        label="Team name"
        autoComplete="organization"
        required
        hint="Creates a new workspace with default pipeline stages."
        error={state.fieldErrors?.teamName}
      />

      <FormField
        id="signup-email"
        name="email"
        type="email"
        label="Work email"
        autoComplete="email"
        required
        error={state.fieldErrors?.email}
      />

      <FormField
        id="signup-password"
        name="password"
        type="password"
        label="Password"
        autoComplete="new-password"
        required
        hint="Minimum 8 characters."
        error={state.fieldErrors?.password}
      />

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-base font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Creating account..." : "Create account"}
      </button>

      <p className="text-center text-sm text-[var(--muted)]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
