import { describe, expect, it } from "vitest";
import {
  buildCsv,
  escapeCsvCell,
  parseCsv,
  validateCsvRows,
} from "../src/lib/leads/csv";

describe("CSV formula-injection protection", () => {
  it("prefixes cells starting with =, +, -, or @ with a single quote", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+15551234567")).toBe("'+15551234567");
    expect(escapeCsvCell("-100")).toBe("'-100");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
  });

  it("quotes cells containing commas, quotes, or newlines after prefixing", () => {
    expect(escapeCsvCell('=1+1,"hello"')).toBe('"\'=1+1,""hello"""');
    expect(escapeCsvCell("Normal Name")).toBe("Normal Name");
  });

  it("escapes formula payloads across buildCsv rows", () => {
    const csv = buildCsv(
      ["full_name", "email"],
      [["=HYPERLINK(\"http://bad.example\")", "safe@example.com"]],
    );
    expect(csv).toContain("\"'=HYPERLINK(\"\"http://bad.example\"\")\"");
  });
});

describe("CSV validation, team_id ignoring, and duplicate detection", () => {
  it("ignores any team_id column in the CSV", () => {
    const input = [
      "team_id,type,full_name,email,phone,budget_min,budget_max,timeline,area_of_interest,source",
      "00000000-0000-0000-0000-000000000999,buyer,Alex Rivera,alex.rivera@example.com,555-0101,300000,450000,30 days,Downtown,website",
    ].join("\n");

    const parsed = parseCsv(input);
    const result = validateCsvRows(
      parsed.headers,
      parsed.rows,
      new Set<string>(),
      new Set<string>(),
    );

    expect(result.failedRows).toHaveLength(0);
    expect(result.duplicateRows).toHaveLength(0);
    expect(result.validRows).toHaveLength(1);
    const lead = result.validRows[0];
    expect(lead?.fullName).toBe("Alex Rivera");
    expect("team_id" in (lead ?? {})).toBe(false);
    expect("teamId" in (lead ?? {})).toBe(false);
  });

  it("detects duplicates against existing team emails/phones and within the same CSV", () => {
    const input = [
      "type,full_name,email,phone",
      "buyer,Existing Email,taken@example.com,555-0100",
      "seller,Existing Phone,fresh@example.com,(555) 010-2222",
      "buyer,First Valid,new.lead@example.com,555-0103",
      "buyer,Dup Email In File,NEW.LEAD@example.com,555-0104",
      "seller,Dup Phone In File,another@example.com,5550103",
      "buyer,Bad Row,,",
    ].join("\n");

    const parsed = parseCsv(input);
    const result = validateCsvRows(
      parsed.headers,
      parsed.rows,
      new Set<string>(["taken@example.com"]),
      new Set<string>(["5550102222"]),
    );

    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.fullName).toBe("First Valid");

    expect(result.duplicateRows).toHaveLength(4);
    expect(result.duplicateRows.map((d) => d.rowNumber)).toEqual([2, 3, 5, 6]);

    expect(result.failedRows).toHaveLength(1);
    expect(result.failedRows[0]?.rowNumber).toBe(7);
  });
});
