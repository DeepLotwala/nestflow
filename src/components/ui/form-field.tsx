import type { InputHTMLAttributes } from "react";

type FormFieldProps = {
  id: string;
  name: string;
  label: string;
  error?: string;
  hint?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name">;

export function FormField({
  id,
  name,
  label,
  error,
  hint,
  className = "",
  ...props
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--ink)]"
      >
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`min-h-[44px] w-full rounded-[10px] border bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] transition-colors duration-150 placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
          error ? "border-[var(--danger)]" : "border-[var(--control-border)]"
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-sm text-[var(--muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
