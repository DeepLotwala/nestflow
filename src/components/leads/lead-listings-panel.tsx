"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  linkListingAction,
  unlinkListingAction,
  type LinkListingState,
} from "@/lib/listings/link-actions";

export type LinkedListingItem = {
  id: string;
  address: string;
  city: string | null;
  price: number | null;
  status: string;
};

const initialState: LinkListingState = {
  status: "idle",
};

function formatPrice(price: number | null): string {
  if (price === null) return "Price not set";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(price);
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ");
}

type LeadListingsPanelProps = {
  leadId: string;
  linkedListings: LinkedListingItem[];
  availableListings: LinkedListingItem[];
};

export function LeadListingsPanel({
  leadId,
  linkedListings,
  availableListings,
}: LeadListingsPanelProps) {
  const [state, formAction, isLinking] = useActionState(
    linkListingAction,
    initialState
  );
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const [isUnlinking, startUnlink] = useTransition();

  function handleUnlink(listingId: string) {
    setUnlinkError(null);
    startUnlink(async () => {
      const res = await unlinkListingAction({ leadId, listingId });
      if (!res.ok) {
        setUnlinkError(res.error ?? "Could not unlink listing.");
      }
    });
  }

  return (
    <section
      aria-labelledby="linked-listings-heading"
      className="space-y-6 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="linked-listings-heading"
          className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]"
        >
          Linked listings
        </h2>
        <Link
          href="/listings"
          className="text-sm font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Manage listings
        </Link>
      </div>

      <form
        action={formAction}
        noValidate
        className={
          availableListings.length > 0
            ? "flex flex-col gap-3 sm:flex-row sm:items-end"
            : "hidden"
        }
      >
        <input type="hidden" name="leadId" value={leadId} />

        <div className="flex-1 space-y-2">
          <label
            htmlFor="link-listing-id"
            className="block text-sm font-medium text-[var(--ink)]"
          >
            Link a team listing
          </label>
          <select
            id="link-listing-id"
            name="listingId"
            defaultValue={availableListings[0]?.id ?? ""}
            aria-invalid={state.fieldError ? true : undefined}
            aria-describedby={
              state.fieldError ? "link-listing-error" : undefined
            }
            className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {availableListings.map((item) => (
              <option key={item.id} value={item.id}>
                {item.address}
                {item.city ? `, ${item.city}` : ""} · {formatPrice(item.price)}
              </option>
            ))}
          </select>
          {state.fieldError && (
            <p
              id="link-listing-error"
              role="alert"
              className="text-sm text-[var(--danger)]"
            >
              {state.fieldError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLinking}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
        >
          {isLinking ? "Linking..." : "Link listing"}
        </button>
      </form>

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {state.message}
        </div>
      )}

      {state.status === "success" && state.message && (
        <div
          role="status"
          className="rounded-[10px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent)]"
        >
          {state.message}
        </div>
      )}

      {unlinkError && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {unlinkError}
        </div>
      )}

      {linkedListings.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[var(--hairline)] p-6 text-center">
          <p className="text-base font-medium text-[var(--ink)]">
            No linked listings yet
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {availableListings.length > 0
              ? "Select a listing above to link it to this lead."
              : "Create a mock listing on the Listings page to link it here."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--hairline)]">
          {linkedListings.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-medium text-[var(--ink)]">
                    {item.address}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                      item.status === "active"
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                    }`}
                  >
                    {formatStatus(item.status)}
                  </span>
                </div>
                <p className="text-sm text-[var(--muted)]">
                  {item.city ? `${item.city} · ` : ""}
                  {formatPrice(item.price)}
                </p>
              </div>

              <button
                type="button"
                disabled={isUnlinking}
                onClick={() => handleUnlink(item.id)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
              >
                Unlink
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
