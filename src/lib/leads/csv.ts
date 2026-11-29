import { leadSchema } from "./schema";

export const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_CSV_ROWS = 1000;

export const CSV_TEMPLATE_HEADERS = [
  "type",
  "full_name",
  "email",
  "phone",
  "budget_min",
  "budget_max",
  "timeline",
  "area_of_interest",
  "source",
] as const;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Neutralize CSV formula injection (=, +, -, @)
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(
  headers: readonly string[],
  rows: unknown[][]
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}

export function parseCsv(text: string): {
  headers: string[];
  rows: string[][];
} {
  const clean = text.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    records.push(row);
  }

  const nonEmpty = records.filter((r) => r.some((c) => c.trim().length > 0));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0]!.map((h) => h.trim().toLowerCase());
  const rows = nonEmpty.slice(1);
  return { headers, rows };
}

export type ValidCsvLead = {
  rowNumber: number;
  type: "buyer" | "seller" | "relocation" | "other";
  fullName: string;
  email: string | null;
  phone: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  timeline: string | null;
  areaOfInterest: string | null;
  source: string;
};

export type CsvRowIssue = {
  rowNumber: number;
  label: string;
  reason: string;
};

export function normalizePhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  return digits.length > 0 ? digits : phone.trim();
}

export function validateCsvRows(
  headers: string[],
  rows: string[][],
  existingEmails: Set<string>,
  existingPhones: Set<string>
): {
  validRows: ValidCsvLead[];
  failedRows: CsvRowIssue[];
  duplicateRows: CsvRowIssue[];
} {
  const validRows: ValidCsvLead[] = [];
  const failedRows: CsvRowIssue[] = [];
  const duplicateRows: CsvRowIssue[] = [];

  const seenEmails = new Set(existingEmails);
  const seenPhones = new Set(existingPhones);

  const indexOf = (name: string) => headers.indexOf(name);
  const getCell = (row: string[], name: string) => {
    const idx = indexOf(name);
    return idx >= 0 ? (row[idx] ?? "").trim() : "";
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const rowNumber = i + 2; // 1-based including header
    const rawName = getCell(row, "full_name") || `Row ${rowNumber}`;

    // Explicitly ignore any team_id / teamId column from the uploaded file.
    const candidate = {
      type: (getCell(row, "type") || "buyer").toLowerCase(),
      fullName: getCell(row, "full_name"),
      email: getCell(row, "email"),
      phone: getCell(row, "phone"),
      budgetMin: getCell(row, "budget_min"),
      budgetMax: getCell(row, "budget_max"),
      timeline: getCell(row, "timeline"),
      areaOfInterest: getCell(row, "area_of_interest"),
      source: getCell(row, "source") || "website",
    };

    const parsed = leadSchema.safeParse(candidate);
    if (!parsed.success) {
      failedRows.push({
        rowNumber,
        label: rawName,
        reason: parsed.error.issues[0]?.message ?? "Invalid row values.",
      });
      continue;
    }

    const emailKey = parsed.data.email?.toLowerCase() ?? null;
    const phoneKey = normalizePhone(parsed.data.phone);

    if (
      (emailKey && seenEmails.has(emailKey)) ||
      (phoneKey && seenPhones.has(phoneKey))
    ) {
      duplicateRows.push({
        rowNumber,
        label: parsed.data.fullName,
        reason: "Duplicate email or phone already exists in team or CSV.",
      });
      continue;
    }

    if (emailKey) seenEmails.add(emailKey);
    if (phoneKey) seenPhones.add(phoneKey);

    validRows.push({
      rowNumber,
      type: parsed.data.type,
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      budgetMin: parsed.data.budgetMin,
      budgetMax: parsed.data.budgetMax,
      timeline: parsed.data.timeline,
      areaOfInterest: parsed.data.areaOfInterest,
      source: parsed.data.source,
    });
  }

  return { validRows, failedRows, duplicateRows };
}
