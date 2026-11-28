"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, type AuthFormState } from "@/lib/auth/actions";
import { FormField } from "@/components/ui/form-field";

const initialState: AuthFormState = {
  status: "idle",
};

type LoginFormProps = {
  nextPath?: string;
  callbackError?: boolean;
};

export function LoginForm({ nextPath, callbackError }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  const bannerMessage =
    state.status === "error"
      ? state.message
      : callbackError
        ? "Could not verify your sign-in link. Please sign in with your password."
        : undefined;

  return (
    <form action={formAction} noValidate className="space-y-5">
      {nextPath && <input type="hidden" name="next" value={nextPath} />}

      {bannerMessage && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {bannerMessage}
        </div>
      )}

      <FormField
        id="login-email"
        name="email"
        type="email"
        label="Email address"
        autoComplete="email"
        required
        error={state.fieldErrors?.email}
      />

      <FormField
        id="login-password"
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-base font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Signing in..." : "Sign in"}
      </button>

      <p className="text-center text-sm text-[var(--muted)]">
        New to NestFlow?{" "}
        <Link
          href="/signup"
          className="font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Create a team account
        </Link>
      </p>
    </form>
  );
}
