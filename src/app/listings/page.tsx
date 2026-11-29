import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import {
  ListingsManager,
  type ListingItem,
} from "@/components/listings/listings-manager";
import { requireUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Listings — NestFlow",
};

type RawListingRow = {
  id: string;
  address: string;
  city: string | null;
  price: number | null;
  beds: number | null;
  baths: number | null;
  status: string;
  lead_listings: Array<{
    leads:
      | { id: string; full_name: string }
      | { id: string; full_name: string }[]
      | null;
  }> | null;
};

export default async function ListingsPage() {
  const { supabase, profile } = await requireUserProfile("/listings");

  // RLS on leads ensures each listing only returns linked leads the current user can see.
  const { data: listingsData } = await supabase
    .from("listings")
    .select(
      "id, address, city, price, beds, baths, status, lead_listings(leads(id, full_name))"
    )
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<RawListingRow[]>();

  const listings: ListingItem[] = (listingsData ?? []).map((row) => {
    const linkedLeads: Array<{ id: string; fullName: string }> = [];
    for (const link of row.lead_listings ?? []) {
      const leadObj = Array.isArray(link.leads) ? link.leads[0] : link.leads;
      if (leadObj) {
        linkedLeads.push({ id: leadObj.id, fullName: leadObj.full_name });
      }
    }
    return {
      id: row.id,
      address: row.address,
      city: row.city,
      price: row.price,
      beds: row.beds,
      baths: row.baths,
      status: row.status,
      linkedLeads,
    };
  });

  return (
    <AppShell
      activeNav="listings"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      isAdmin={profile.role === "admin"}
      title="Listings"
      subtitle="Manage synthetic mock properties for your team."
    >
      <ListingsManager listings={listings} />
    </AppShell>
  );
}
