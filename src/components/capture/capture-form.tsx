"use client";

import { useState } from "react";
import { FormField } from "@/components/ui/form-field";

type CaptureFormProps = {
  slug: string;
  teamName: string;
};

type FieldErrors = Partial<
  Record<
    | "type"
    | "fullName"
    | "email"
    | "phone"
    | "budgetMin"
    | "budgetMax"
    | "timeline"
    | "areaOfInterest"
    | "consentContact",
    string
  >
>;

export function CaptureForm({ slug, teamName }: CaptureFormProps) {
  const [type, setType] = useState<"buyer" | "seller" | "relocation" | "other">(
    "buyer"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [timeline, setTimeline] = useState("");
  const [areaOfInterest, setAreaOfInterest] = useState("");
  const [consentContact, setConsentContact] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = await fetch(`/api/capture/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          fullName,
          email,
          phone,
          budgetMin,
          budgetMax,
          timeline,
          areaOfInterest,
          consentContact,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: FieldErrors;
      };

      if (!response.ok) {
        setFormError(data.error ?? "Please check your details and try again.");
        setFieldErrors(data.fieldErrors ?? {});
        return;
      }

      setSubmitted(true);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-[14px] border border-[var(--accent)] bg-[var(--accent-soft)] p-6 text-[var(--accent)]"
      >
        <h2 className="text-xl font-semibold tracking-[-0.02em]">
          Inquiry received
        </h2>
        <p className="text-base text-[var(--ink)]">
          Thank you for reaching out to {teamName}. An agent will follow up
          shortly.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {formError}
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="capture-type"
          className="block text-sm font-medium text-[var(--ink)]"
        >
          How can we help?
        </label>
        <select
          id="capture-type"
          name="type"
          value={type}
          onChange={(e) =>
            setType(
              e.target.value as "buyer" | "seller" | "relocation" | "other"
            )
          }
          aria-invalid={fieldErrors.type ? true : undefined}
          aria-describedby={fieldErrors.type ? "capture-type-error" : undefined}
          className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <option value="buyer">Buying a home</option>
          <option value="seller">Selling a home</option>
          <option value="relocation">Relocating</option>
          <option value="other">Other inquiry</option>
        </select>
        {fieldErrors.type && (
          <p
            id="capture-type-error"
            role="alert"
            className="text-sm text-[var(--danger)]"
          >
            {fieldErrors.type}
          </p>
        )}
      </div>

      <FormField
        id="capture-full-name"
        name="fullName"
        type="text"
        label="Full name"
        autoComplete="name"
        required
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        error={fieldErrors.fullName}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="capture-email"
          name="email"
          type="email"
          label="Email address"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          hint="Email or phone required."
          error={fieldErrors.email}
        />

        <FormField
          id="capture-phone"
          name="phone"
          type="tel"
          label="Phone number"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={fieldErrors.phone}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="capture-budget-min"
          name="budgetMin"
          type="number"
          min="0"
          step="1000"
          label="Minimum budget (USD)"
          value={budgetMin}
          onChange={(e) => setBudgetMin(e.target.value)}
          error={fieldErrors.budgetMin}
        />

        <FormField
          id="capture-budget-max"
          name="budgetMax"
          type="number"
          min="0"
          step="1000"
          label="Maximum budget (USD)"
          value={budgetMax}
          onChange={(e) => setBudgetMax(e.target.value)}
          error={fieldErrors.budgetMax}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="capture-area"
          name="areaOfInterest"
          type="text"
          label="Area of interest"
          value={areaOfInterest}
          onChange={(e) => setAreaOfInterest(e.target.value)}
          error={fieldErrors.areaOfInterest}
        />

        <FormField
          id="capture-timeline"
          name="timeline"
          type="text"
          label="Target timeline"
          value={timeline}
          onChange={(e) => setTimeline(e.target.value)}
          error={fieldErrors.timeline}
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="capture-consent"
          className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[10px] border border-[var(--hairline)] bg-[var(--bg)] p-3"
        >
          <input
            id="capture-consent"
            name="consentContact"
            type="checkbox"
            checked={consentContact}
            onChange={(e) => setConsentContact(e.target.checked)}
            aria-invalid={fieldErrors.consentContact ? true : undefined}
            aria-describedby={
              fieldErrors.consentContact ? "capture-consent-error" : undefined
            }
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          />
          <span className="text-sm text-[var(--ink)]">
            I agree to be contacted by {teamName} regarding my real estate
            inquiry.
          </span>
        </label>
        {fieldErrors.consentContact && (
          <p
            id="capture-consent-error"
            role="alert"
            className="text-sm text-[var(--danger)]"
          >
            {fieldErrors.consentContact}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-base font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Sending inquiry..." : "Send inquiry"}
      </button>
    </form>
  );
}
