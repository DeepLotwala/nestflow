"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { FormField } from "@/components/ui/form-field";
import {
  createListingAction,
  deleteListingAction,
  updateListingAction,
  type ListingFormState,
} from "@/lib/listings/actions";

export type ListingItem = {
  id: string;
  address: string;
  city: string | null;
  price: number | null;
  beds: number | null;
  baths: number | null;
  status: string;
  linkedLeads?: Array<{ id: string; fullName: string }>;
};

const initialState: ListingFormState = {
  status: "idle",
};

function formatPrice(price: number | null): string {
  if (price === null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(price);
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

type ListingsManagerProps = {
  listings: ListingItem[];
};

export function ListingsManager({ listings }: ListingsManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<ListingItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const [createState, createAction, isCreating] = useActionState(
    async (prev: ListingFormState, formData: FormData) => {
      const next = await createListingAction(prev, formData);
      if (next.status === "success") {
        setShowCreate(false);
        router.refresh();
      }
      return next;
    },
    initialState
  );

  const [editState, editAction, isUpdating] = useActionState(
    async (prev: ListingFormState, formData: FormData) => {
      const next = await updateListingAction(prev, formData);
      if (next.status === "success") {
        setEditing(null);
        router.refresh();
      }
      return next;
    },
    initialState
  );

  const activeFormState = editing ? editState : createState;
  const isFormOpen = Boolean(editing || showCreate);

  function handleDelete(id: string) {
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteListingAction(id);
      if (!result.ok && result.error) {
        setDeleteError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[var(--muted)]">
          Mock property records only — synthetic demo data.
        </p>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowCreate((open) => !open);
          }}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {showCreate ? "Close form" : "New listing"}
        </button>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {deleteError}
        </div>
      )}

      {isFormOpen && (
        <form
          key={editing ? editing.id : "create"}
          action={editing ? editAction : createAction}
          noValidate
          className="space-y-5 rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(20,22,29,0.04)]"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {editing ? "Edit mock listing" : "Create mock listing"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setShowCreate(false);
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Cancel
            </button>
          </div>

          {activeFormState.status === "error" && activeFormState.message && (
            <div
              role="alert"
              className="rounded-[10px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
            >
              {activeFormState.message}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="listing-address"
              name="address"
              type="text"
              label="Street address"
              required
              defaultValue={editing?.address ?? ""}
              error={activeFormState.fieldErrors?.address}
            />
            <FormField
              id="listing-city"
              name="city"
              type="text"
              label="City"
              defaultValue={editing?.city ?? ""}
              error={activeFormState.fieldErrors?.city}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <FormField
              id="listing-price"
              name="price"
              type="number"
              min="0"
              step="1000"
              label="Price (USD)"
              defaultValue={editing?.price ?? ""}
              error={activeFormState.fieldErrors?.price}
            />
            <FormField
              id="listing-beds"
              name="beds"
              type="number"
              min="0"
              step="1"
              label="Beds"
              defaultValue={editing?.beds ?? ""}
              error={activeFormState.fieldErrors?.beds}
            />
            <FormField
              id="listing-baths"
              name="baths"
              type="number"
              min="0"
              step="0.5"
              label="Baths"
              defaultValue={editing?.baths ?? ""}
              error={activeFormState.fieldErrors?.baths}
            />
            <div className="space-y-2">
              <label
                htmlFor="listing-status"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                Status
              </label>
              <select
                id="listing-status"
                name="status"
                defaultValue={editing?.status ?? "active"}
                className="min-h-[44px] w-full rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="sold">Sold</option>
                <option value="off_market">Off market</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isCreating || isUpdating}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
          >
            {editing
              ? isUpdating
                ? "Saving..."
                : "Save changes"
              : isCreating
                ? "Creating..."
                : "Save listing"}
          </button>
        </form>
      )}

      {listings.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            No mock listings yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            Create a synthetic listing to link properties to leads in your
            pipeline.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(20,22,29,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Team mock listings</caption>
              <thead className="border-b border-[var(--hairline)] bg-[var(--bg)]">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Property
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Price
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Specs
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Linked leads
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-right text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {listings.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors duration-150 hover:bg-[var(--bg)]"
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-[var(--ink)]">
                        {item.address}
                      </div>
                      <div className="mt-0.5 text-sm text-[var(--muted)]">
                        {item.city ?? "—"}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-[var(--ink)]">
                      {formatPrice(item.price)}
                    </td>
                    <td className="px-6 py-4 text-sm text-[var(--muted)]">
                      {item.beds ?? "—"} bd · {item.baths ?? "—"} ba
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          item.status === "active"
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "bg-[var(--warm-soft)] text-[var(--warm-ink)]"
                        }`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[var(--muted)]">
                      {item.linkedLeads && item.linkedLeads.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.linkedLeads.map((lead) => (
                            <Link
                              key={lead.id}
                              href={`/leads/${lead.id}`}
                              className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                            >
                              {lead.fullName}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <span>None</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreate(false);
                            setEditing(item);
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--control-border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[var(--danger)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
