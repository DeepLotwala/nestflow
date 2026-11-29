"use client";

import { useState, useTransition } from "react";
import { changePasswordAction } from "@/lib/team/actions";

export function ChangePasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    startTransition(async () => {
      const result = await changePasswordAction({
        newPassword,
        confirmPassword,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSuccess(true);
      form.reset();
    });
  }

  return (
    <section
      aria-label="Change password"
      className="max-w-lg rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6"
    >
      <h2 className="text-base font-semibold text-[var(--ink)]">
        Change password
      </h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Update your account password. If you signed in with a temporary
        password, choose a new one here.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label
            htmlFor="new-password"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            New password
          </label>
          <input
            id="new-password"
            name="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby={error ? "password-form-error" : "password-hint"}
            className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />
          <p id="password-hint" className="mt-1 text-xs text-[var(--muted)]">
            Must be at least 8 characters.
          </p>
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Confirm new password
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby={error ? "password-form-error" : undefined}
            className="mt-1.5 min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />
        </div>

        {error && (
          <div
            id="password-form-error"
            role="alert"
            className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-[10px] border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-4 py-3 text-sm font-medium text-[var(--accent)]"
          >
            Password updated.
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {isPending ? "Updating..." : "Update password"}
        </button>
      </form>
    </section>
  );
}
