import { config as loadEnv } from "dotenv";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: ".env.local" });
loadEnv();

const DEMO_TEAM_NAME = "NestFlow Demo Realty";
const DEMO_TEAM_SLUG = "nestflow-demo";

const DEMO_USERS = [
  {
    email: "demo-admin@example.com",
    fullName: "Morgan Vance",
    role: "admin",
  },
  {
    email: "demo-agent-1@example.com",
    fullName: "Samira Patel",
    role: "agent",
  },
  {
    email: "demo-agent-2@example.com",
    fullName: "Liam O'Connor",
    role: "agent",
  },
  {
    email: "demo-agent-3@example.com",
    fullName: "Elena Rostova",
    role: "agent",
  },
];

const STAGES = [
  "New",
  "Contacted",
  "Showing",
  "Offer",
  "Under Contract",
  "Closed",
  "Lost",
];

const SOURCES = [
  "website",
  "referral",
  "open_house",
  "social",
  "portal_mock",
  "sign_call",
];

const AREAS = [
  "Northside",
  "Downtown",
  "Oakridge",
  "Riverfront",
  "Westgate",
  "Meadowbrook",
];

const FAKE_NAMES = [
  "Avery Brooks",
  "Jordan Mercer",
  "Taylor Bennett",
  "Riley Callahan",
  "Casey Whitaker",
  "Quinn Maddox",
  "Harper Prescott",
  "Rowan Sinclair",
  "Emerson Holloway",
  "Dakota Sterling",
  "Parker Gallagher",
  "Sawyer Donovan",
  "Finley Harrington",
  "Blake Thornton",
  "Reese Montgomery",
  "Peyton Kensington",
  "Cameron Ashby",
  "Skyler Hawthorne",
  "Hayden Carmichael",
  "Logan Fitzroy",
  "Kendall Ellington",
  "Morgan Aldridge",
  "Drew Kensington",
  "Tatum Waverly",
  "Sutton Beaumont",
  "Elliot Halstead",
  "Devon Langford",
  "Jamie Caldwell",
  "Phoenix Lindqvist",
  "Kai Takahashi",
  "Noel Castellano",
  "Arden Pellegrini",
  "Remy Bouchard",
  "Soren Lindholm",
  "Nadia Kovacs",
  "Tariq Al-Mansoor",
  "Priya Subramanian",
  "Mateo Villalobos",
  "Hana Watanabe",
  "Owen MacLeod",
];

function assertSafety() {
  if (process.env.ALLOW_SEED !== "true") {
    throw new Error(
      "Refusing to run seed: set ALLOW_SEED=true to confirm seeding."
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const allowListRaw = process.env.SEED_ALLOWED_SUPABASE_URLS?.trim() ?? "";
  const allowedUrls = allowListRaw
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const normalizedUrl = supabaseUrl.replace(/\/+$/, "");
  if (allowedUrls.length === 0 || !allowedUrls.includes(normalizedUrl)) {
    throw new Error(
      `Refusing to run seed: NEXT_PUBLIC_SUPABASE_URL (${normalizedUrl}) is not in SEED_ALLOWED_SUPABASE_URLS.`
    );
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error(
      "Refusing to run seed: set SEED_DEMO_PASSWORD (at least 8 characters)."
    );
  }

  return { supabaseUrl, serviceRoleKey, demoPassword };
}

async function resetDemoTeam(admin) {
  const { data: existingTeams, error: teamLookupErr } = await admin
    .from("teams")
    .select("id")
    .or(`slug.eq.${DEMO_TEAM_SLUG},name.eq.${DEMO_TEAM_NAME}`);

  if (teamLookupErr) {
    throw new Error(`Failed to look up demo team: ${teamLookupErr.message}`);
  }

  for (const team of existingTeams ?? []) {
    const { error: delTeamErr } = await admin
      .from("teams")
      .delete()
      .eq("id", team.id);
    if (delTeamErr) {
      throw new Error(`Failed to reset demo team: ${delTeamErr.message}`);
    }
  }

  const demoEmails = new Set(DEMO_USERS.map((u) => u.email.toLowerCase()));
  let page = 1;
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Failed to list auth users: ${error.message}`);
    }
    const users = data?.users ?? [];
    for (const user of users) {
      if (user.email && demoEmails.has(user.email.toLowerCase())) {
        const { error: delUserErr } = await admin.auth.admin.deleteUser(
          user.id
        );
        if (delUserErr) {
          throw new Error(
            `Failed to delete demo user ${user.email}: ${delUserErr.message}`
          );
        }
      }
    }
    if (users.length < 200) break;
    page += 1;
  }
}

async function runSeed() {
  const { supabaseUrl, serviceRoleKey, demoPassword } = assertSafety();
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log("Resetting previous demo team data (if any)...");
  await resetDemoTeam(admin);

  console.log("Creating demo team and pipeline stages...");
  const { data: team, error: teamErr } = await admin
    .from("teams")
    .insert({ name: DEMO_TEAM_NAME, slug: DEMO_TEAM_SLUG })
    .select("id")
    .single();
  if (teamErr || !team) {
    throw new Error(`Failed to create demo team: ${teamErr?.message}`);
  }

  const stageRows = STAGES.map((name, idx) => ({
    team_id: team.id,
    name,
    position: idx + 1,
  }));
  const { data: stages, error: stagesErr } = await admin
    .from("pipeline_stages")
    .insert(stageRows)
    .select("id, name, position")
    .order("position", { ascending: true });
  if (stagesErr || !stages) {
    throw new Error(`Failed to create stages: ${stagesErr?.message}`);
  }

  console.log("Creating 1 admin and 3 agents...");
  const createdMembers = [];
  for (const member of DEMO_USERS) {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: member.email,
        password: demoPassword,
        email_confirm: true,
        app_metadata: {
          team_id: team.id,
          role: member.role,
        },
        user_metadata: {
          full_name: member.fullName,
        },
      });
    if (createErr || !created.user) {
      throw new Error(
        `Failed to create ${member.email}: ${createErr?.message}`
      );
    }
    createdMembers.push({
      id: created.user.id,
      email: member.email,
      fullName: member.fullName,
      role: member.role,
    });
  }

  const agents = createdMembers.filter((m) => m.role === "agent");
  const adminUser = createdMembers.find((m) => m.role === "admin");

  console.log("Creating 40 synthetic leads...");
  const now = Date.now();
  const leadInputs = FAKE_NAMES.map((fullName, i) => {
    const daysAgo = (i * 3) % 42;
    const createdAtMs = now - daysAgo * 86_400_000 - (i % 8) * 3_600_000;
    const stage = stages[i % stages.length];
    const owner = agents[i % agents.length] ?? adminUser;
    const source = SOURCES[i % SOURCES.length];
    const area = AREAS[i % AREAS.length];
    const slugName = fullName
      .toLowerCase()
      .replace(/[^a-z]+/g, ".")
      .replace(/^\.|\.$/g, "");
    const phoneSuffix = String(i).padStart(2, "0");

    // Leave ~25% uncontacted; vary response time from 2m to 6h for the rest.
    const isContacted = i % 4 !== 0;
    const responseMinutes = [2, 5, 14, 45, 120, 360][i % 6];
    const firstContactedAt = isContacted
      ? new Date(createdAtMs + responseMinutes * 60_000).toISOString()
      : null;

    const budgetMin = 280_000 + (i % 7) * 50_000;
    const budgetMax = budgetMin + 120_000;

    return {
      team_id: team.id,
      assigned_to: owner.id,
      stage_id: stage.id,
      type: i % 5 === 0 ? "seller" : "buyer",
      full_name: fullName,
      email: `${slugName}@example.com`,
      phone: `555-01${phoneSuffix}`,
      source,
      budget_min: budgetMin,
      budget_max: budgetMax,
      timeline: i % 3 === 0 ? "30-60 days" : "1-3 months",
      area_of_interest: area,
      consent_contact: true,
      consent_at: new Date(createdAtMs).toISOString(),
      first_contacted_at: firstContactedAt,
      created_at: new Date(createdAtMs).toISOString(),
      updated_at: new Date(createdAtMs).toISOString(),
    };
  });

  const { data: leads, error: leadsErr } = await admin
    .from("leads")
    .insert(leadInputs)
    .select("id, full_name, assigned_to, stage_id, first_contacted_at");
  if (leadsErr || !leads) {
    throw new Error(`Failed to create leads: ${leadsErr?.message}`);
  }

  console.log("Creating mock listings and linking to leads...");
  const mockListings = [
    {
      team_id: team.id,
      address: "101 Mock Maple Ave",
      city: "Springfield",
      price: 425000,
      beds: 3,
      baths: 2.0,
      status: "active",
    },
    {
      team_id: team.id,
      address: "204 Synthetic Pine Ct",
      city: "Springfield",
      price: 560000,
      beds: 4,
      baths: 2.5,
      status: "active",
    },
    {
      team_id: team.id,
      address: "308 Demo Cedar Blvd",
      city: "Shelbyville",
      price: 349000,
      beds: 2,
      baths: 2.0,
      status: "pending",
    },
    {
      team_id: team.id,
      address: "412 Sample Birch Ln",
      city: "Oakridge",
      price: 690000,
      beds: 4,
      baths: 3.5,
      status: "active",
    },
    {
      team_id: team.id,
      address: "515 Placeholder Elm Dr",
      city: "Riverfront",
      price: 510000,
      beds: 3,
      baths: 2.5,
      status: "sold",
    },
  ];

  const { data: listings, error: listingsErr } = await admin
    .from("listings")
    .insert(mockListings)
    .select("id, address");
  if (listingsErr || !listings) {
    throw new Error(`Failed to create listings: ${listingsErr?.message}`);
  }

  const leadListingRows = [];
  for (let i = 0; i < 10; i += 1) {
    const lead = leads[i];
    const listing = listings[i % listings.length];
    if (lead && listing) {
      leadListingRows.push({ lead_id: lead.id, listing_id: listing.id });
    }
  }
  const { error: llErr } = await admin
    .from("lead_listings")
    .insert(leadListingRows);
  if (llErr) {
    throw new Error(`Failed to link listings: ${llErr.message}`);
  }

  console.log("Creating tasks (overdue, due today, upcoming, completed)...");
  const endOfToday = new Date();
  endOfToday.setHours(17, 30, 0, 0);
  if (endOfToday.getTime() < now) {
    endOfToday.setTime(now + 2 * 3_600_000);
  }

  const taskInputs = [
    // Overdue tasks
    ...leads.slice(0, 4).map((lead, idx) => ({
      team_id: team.id,
      lead_id: lead.id,
      assigned_to: lead.assigned_to,
      title: `Follow up with ${lead.full_name}`,
      due_at: new Date(now - (idx + 1) * 86_400_000).toISOString(),
      completed_at: null,
    })),
    // Due today tasks
    ...leads.slice(4, 8).map((lead) => ({
      team_id: team.id,
      lead_id: lead.id,
      assigned_to: lead.assigned_to,
      title: `Call ${lead.full_name} about tour`,
      due_at: endOfToday.toISOString(),
      completed_at: null,
    })),
    // Upcoming tasks
    ...leads.slice(8, 12).map((lead, idx) => ({
      team_id: team.id,
      lead_id: lead.id,
      assigned_to: lead.assigned_to,
      title: `Send comps to ${lead.full_name}`,
      due_at: new Date(now + (idx + 2) * 86_400_000).toISOString(),
      completed_at: null,
    })),
    // Completed tasks
    ...leads.slice(12, 15).map((lead) => ({
      team_id: team.id,
      lead_id: lead.id,
      assigned_to: lead.assigned_to,
      title: `Initial intro for ${lead.full_name}`,
      due_at: new Date(now - 3 * 86_400_000).toISOString(),
      completed_at: new Date(now - 2 * 86_400_000).toISOString(),
    })),
  ];

  const { error: tasksErr } = await admin.from("tasks").insert(taskInputs);
  if (tasksErr) {
    throw new Error(`Failed to create tasks: ${tasksErr.message}`);
  }

  console.log("Creating activities...");
  const activityInputs = leads.slice(0, 20).flatMap((lead, idx) => {
    const entries = [
      {
        lead_id: lead.id,
        user_id: lead.assigned_to,
        type: "note",
        body: `Seeded intake note for ${lead.full_name}.`,
      },
    ];
    if (lead.first_contacted_at) {
      entries.push({
        lead_id: lead.id,
        user_id: lead.assigned_to,
        type: idx % 2 === 0 ? "call" : "email",
        body:
          idx % 2 === 0
            ? "Spoke briefly about preferred neighborhoods and timeline."
            : "Sent introductory listings matching budget.",
      });
    }
    return entries;
  });

  const { error: actErr } = await admin
    .from("activities")
    .insert(activityInputs);
  if (actErr) {
    throw new Error(`Failed to create activities: ${actErr.message}`);
  }

  console.log("\nSeed complete!");
  console.log(`Team: ${DEMO_TEAM_NAME} (slug: ${DEMO_TEAM_SLUG})`);
  console.log(
    "Demo logins (password is the SEED_DEMO_PASSWORD environment variable):"
  );
  for (const user of createdMembers) {
    console.log(`  - [${user.role}] ${user.email} (${user.fullName})`);
  }
}

runSeed().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
