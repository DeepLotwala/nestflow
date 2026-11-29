import { NextResponse } from "next/server";
import { publicCaptureSchema } from "@/lib/capture/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`capture:${ip}`, 5, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Too many submissions. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = publicCaptureSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please fix the highlighted fields.",
        fieldErrors,
      },
      { status: 400 }
    );
  }

  const { slug } = await context.params;
  const admin = createAdminClient();

  const { data: team, error: teamError } = await admin
    .from("teams")
    .select("id")
    .eq("slug", slug)
    .maybeSingle<{ id: string }>();

  if (teamError || !team) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }

  const { data: firstStage } = await admin
    .from("pipeline_stages")
    .select("id")
    .eq("team_id", team.id)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string }>();

  const payload = parsed.data;

  const { data: inserted, error: insertError } = await admin
    .from("leads")
    .insert({
      team_id: team.id,
      stage_id: firstStage?.id ?? null,
      type: payload.type,
      full_name: payload.fullName,
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      source: "website",
      budget_min: payload.budgetMin ?? null,
      budget_max: payload.budgetMax ?? null,
      timeline: payload.timeline ?? null,
      area_of_interest: payload.areaOfInterest ?? null,
      consent_contact: true,
      consent_at: new Date().toISOString(),
    })
    .select("id")
    .single<{ id: string }>();

  if (insertError || !inserted) {
    console.error("Lead capture insert failed:", insertError);
    return NextResponse.json(
      { error: "Could not save your inquiry. Please try again." },
      { status: 500 }
    );
  }

  try {
    const { error: rpcError } = await admin.rpc("assign_lead_round_robin", {
      p_lead_id: inserted.id,
    });
    if (rpcError) {
      console.error("Round-robin assignment failed:", rpcError);
    }
  } catch (err) {
    console.error("Round-robin assignment threw:", err);
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
