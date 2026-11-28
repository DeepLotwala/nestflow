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

export default async function ListingsPage() {
  const { supabase, profile } = await requireUserProfile("/listings");

  const { data: listingsData } = await supabase
    .from("listings")
    .select("id, address, city, price, beds, baths, status")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<ListingItem[]>();

  return (
    <AppShell
      activeNav="listings"
      fullName={profile.fullName}
      email={profile.email}
      teamName={profile.teamName}
      title="Listings"
      subtitle="Manage synthetic mock properties for your team."
    >
      <ListingsManager listings={listingsData ?? []} />
    </AppShell>
  );
}
