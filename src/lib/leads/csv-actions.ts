"use server";

import { revalidatePath } from "next/cache";
import {
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  normalizePhone,
  parseCsv,
  validateCsvRows,
  type CsvRowIssue,
  type ValidCsvLead,
} from "@/lib/leads/csv";
import { leadSchema } from "@/lib/leads/schema";
import { createClient } from "@/lib/supabase/server";

export type CsvPreviewResult =
  | {
      ok: true;
      validRows: ValidCsvLead[];
      failedRows: CsvRowIssue[];
      duplicateRows: CsvRowIssue[];
    }
  | {
      ok: false;
      error: string;
    };

export type CsvCommitResult =
  | {
      ok: true;
      importedCount: number;
      skippedDuplicates: number;
    }
  | {
      ok: false;
      error: string;
    };

async function requireAdminSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in." } as const;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", user.id)
    .single<{ team_id: string; role: "admin" | "agent" }>();

  if (!profile || profile.role !== "admin") {
    return { error: "Only team admins can import leads." } as const;
  }

  return { supabase, user, profile } as const;
}

export async function previewCsvImportAction(
  formData: FormData
): Promise<CsvPreviewResult> {
  const auth = await requireAdminSession();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Unauthorized." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Select a non-empty CSV file." };
  }

  if (file.size > MAX_CSV_BYTES) {
    return { ok: false, error: "CSV file must be 2 MB or smaller." };
  }

  const text = await file.text();
  const { headers, rows } = parseCsv(text);

  if (headers.length === 0 || rows.length === 0) {
    return { ok: false, error: "CSV file contains no data rows." };
  }

  if (rows.length > MAX_CSV_ROWS) {
    return {
      ok: false,
      error: `CSV file exceeds the ${MAX_CSV_ROWS}-row limit (found ${rows.length} rows).`,
    };
  }

  const { data: existingLeads } = await auth.supabase
    .from("leads")
    .select("email, phone")
    .returns<Array<{ email: string | null; phone: string | null }>>();

  const existingEmails = new Set<string>();
  const existingPhones = new Set<string>();
  for (const row of existingLeads ?? []) {
    if (row.email) existingEmails.add(row.email.trim().toLowerCase());
    const p = normalizePhone(row.phone);
    if (p) existingPhones.add(p);
  }

  const result = validateCsvRows(
    headers,
    rows,
    existingEmails,
    existingPhones
  );

  return {
    ok: true,
    ...result,
  };
}

export async function commitCsvImportAction(
  rows: ValidCsvLead[]
): Promise<CsvCommitResult> {
  const auth = await requireAdminSession();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Unauthorized." };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "No valid rows to import." };
  }

  if (rows.length > MAX_CSV_ROWS) {
    return {
      ok: false,
      error: `Cannot import more than ${MAX_CSV_ROWS} rows at once.`,
    };
  }

  const [{ data: existingLeads }, { data: firstStage }] = await Promise.all([
    auth.supabase
      .from("leads")
      .select("email, phone")
      .returns<Array<{ email: string | null; phone: string | null }>>(),
    auth.supabase
      .from("pipeline_stages")
      .select("id")
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle<{ id: string }>(),
  ]);

  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  for (const existing of existingLeads ?? []) {
    if (existing.email) seenEmails.add(existing.email.trim().toLowerCase());
    const p = normalizePhone(existing.phone);
    if (p) seenPhones.add(p);
  }

  const toInsert: Array<{
    team_id: string;
    stage_id: string | null;
    type: "buyer" | "seller" | "relocation" | "other";
    full_name: string;
    email: string | null;
    phone: string | null;
    budget_min: number | null;
    budget_max: number | null;
    timeline: string | null;
    area_of_interest: string | null;
    source: string;
  }> = [];

  let skippedDuplicates = 0;

  for (const row of rows) {
    const parsed = leadSchema.safeParse({
      type: row.type,
      fullName: row.fullName,
      email: row.email ?? "",
      phone: row.phone ?? "",
      budgetMin: row.budgetMin ?? "",
      budgetMax: row.budgetMax ?? "",
      timeline: row.timeline ?? "",
      areaOfInterest: row.areaOfInterest ?? "",
      source: row.source,
    });

    if (!parsed.success) {
      continue;
    }

    const emailKey = parsed.data.email?.toLowerCase() ?? null;
    const phoneKey = normalizePhone(parsed.data.phone);

    if (
      (emailKey && seenEmails.has(emailKey)) ||
      (phoneKey && seenPhones.has(phoneKey))
    ) {
      skippedDuplicates++;
      continue;
    }

    if (emailKey) seenEmails.add(emailKey);
    if (phoneKey) seenPhones.add(phoneKey);

    // team_id is always derived from the authenticated admin's profile.
    toInsert.push({
      team_id: auth.profile.team_id,
      stage_id: firstStage?.id ?? null,
      type: parsed.data.type,
      full_name: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      budget_min: parsed.data.budgetMin,
      budget_max: parsed.data.budgetMax,
      timeline: parsed.data.timeline,
      area_of_interest: parsed.data.areaOfInterest,
      source: parsed.data.source,
    });
  }

  if (toInsert.length === 0) {
    return { ok: true, importedCount: 0, skippedDuplicates };
  }

  const { data: insertedLeads, error: insertErr } = await auth.supabase
    .from("leads")
    .insert(toInsert)
    .select("id")
    .returns<Array<{ id: string }>>();

  if (insertErr || !insertedLeads) {
    return { ok: false, error: "Failed to import leads. Please try again." };
  }

  const activityRows = insertedLeads.map((lead) => ({
    lead_id: lead.id,
    user_id: auth.user.id,
    type: "system" as const,
    body: "Imported via CSV",
  }));

  await auth.supabase.from("activities").insert(activityRows);

  revalidatePath("/leads");
  revalidatePath("/dashboard");

  return {
    ok: true,
    importedCount: insertedLeads.length,
    skippedDuplicates,
  };
}
