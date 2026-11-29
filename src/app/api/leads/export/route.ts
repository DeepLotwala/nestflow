import { NextResponse } from "next/server";
import { buildCsv } from "@/lib/leads/csv";
import { createClient } from "@/lib/supabase/server";

type ExportLeadRow = {
  type: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  source: string;
  budget_min: number | null;
  budget_max: number | null;
  timeline: string | null;
  area_of_interest: string | null;
  created_at: string;
  pipeline_stages: { name: string } | { name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

function pickRelation<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // RLS enforces scope: admins export team leads; agents export only their own.
  const { data: leads, error } = await supabase
    .from("leads")
    .select(
      "type, full_name, email, phone, source, budget_min, budget_max, timeline, area_of_interest, created_at, pipeline_stages(name), profiles(full_name)"
    )
    .order("created_at", { ascending: false })
    .returns<ExportLeadRow[]>();

  if (error) {
    return NextResponse.json(
      { error: "Could not export leads." },
      { status: 500 }
    );
  }

  const headers = [
    "type",
    "full_name",
    "email",
    "phone",
    "source",
    "stage",
    "assigned_to",
    "budget_min",
    "budget_max",
    "timeline",
    "area_of_interest",
    "created_at",
  ];

  const rows = (leads ?? []).map((lead) => [
    lead.type,
    lead.full_name,
    lead.email ?? "",
    lead.phone ?? "",
    lead.source,
    pickRelation(lead.pipeline_stages)?.name ?? "",
    pickRelation(lead.profiles)?.full_name ?? "",
    lead.budget_min ?? "",
    lead.budget_max ?? "",
    lead.timeline ?? "",
    lead.area_of_interest ?? "",
    lead.created_at,
  ]);

  const csv = buildCsv(headers, rows);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nestflow-leads.csv"',
    },
  });
}
