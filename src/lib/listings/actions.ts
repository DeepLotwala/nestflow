"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ListingFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<
    Record<"address" | "city" | "price" | "beds" | "baths" | "status", string>
  >;
};

const optionalNumber = (max: number, integerOnly = false) =>
  z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((val, ctx) => {
      if (val === null || val === undefined || val === "") {
        return null;
      }
      const num = typeof val === "number" ? val : Number(val);
      if (
        !Number.isFinite(num) ||
        num < 0 ||
        num > max ||
        (integerOnly && !Number.isInteger(num))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: integerOnly
            ? `Enter a whole number between 0 and ${max}.`
            : `Enter a valid number between 0 and ${max.toLocaleString("en-US")}.`,
        });
        return z.NEVER;
      }
      return num;
    });

const listingSchema = z.object({
  address: z
    .string()
    .trim()
    .min(3, "Address must be at least 3 characters.")
    .max(160, "Address must be 160 characters or fewer."),
  city: z
    .string()
    .trim()
    .max(100, "City must be 100 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  price: optionalNumber(100_000_000),
  beds: optionalNumber(50, true),
  baths: optionalNumber(50),
  status: z.enum(["active", "pending", "sold", "off_market"], {
    message: "Select a valid listing status.",
  }),
});

export async function createListingAction(
  _prevState: ListingFormState,
  formData: FormData
): Promise<ListingFormState> {
  const parsed = listingSchema.safeParse({
    address: formData.get("address"),
    city: formData.get("city"),
    price: formData.get("price"),
    beds: formData.get("beds"),
    baths: formData.get("baths"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: {
        address: flattened.address?.[0],
        city: flattened.city?.[0],
        price: flattened.price?.[0],
        beds: flattened.beds?.[0],
        baths: flattened.baths?.[0],
        status: flattened.status?.[0],
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("team_id")
    .eq("id", user.id)
    .single<{ team_id: string }>();

  if (profileErr || !profile) {
    return { status: "error", message: "Team profile not found." };
  }

  const { error: insertErr } = await supabase.from("listings").insert({
    team_id: profile.team_id,
    address: parsed.data.address,
    city: parsed.data.city,
    price: parsed.data.price,
    beds: parsed.data.beds,
    baths: parsed.data.baths,
    status: parsed.data.status,
  });

  if (insertErr) {
    return { status: "error", message: "Could not create listing." };
  }

  revalidatePath("/listings");
  return { status: "success", message: "Listing created." };
}

export async function updateListingAction(
  _prevState: ListingFormState,
  formData: FormData
): Promise<ListingFormState> {
  const idParsed = z.string().uuid().safeParse(formData.get("id"));
  if (!idParsed.success) {
    return { status: "error", message: "Invalid listing ID." };
  }

  const parsed = listingSchema.safeParse({
    address: formData.get("address"),
    city: formData.get("city"),
    price: formData.get("price"),
    beds: formData.get("beds"),
    baths: formData.get("baths"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: {
        address: flattened.address?.[0],
        city: flattened.city?.[0],
        price: flattened.price?.[0],
        beds: flattened.beds?.[0],
        baths: flattened.baths?.[0],
        status: flattened.status?.[0],
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "You must be signed in." };
  }

  const { error: updateErr } = await supabase
    .from("listings")
    .update({
      address: parsed.data.address,
      city: parsed.data.city,
      price: parsed.data.price,
      beds: parsed.data.beds,
      baths: parsed.data.baths,
      status: parsed.data.status,
    })
    .eq("id", idParsed.data);

  if (updateErr) {
    return { status: "error", message: "Could not update listing." };
  }

  revalidatePath("/listings");
  return { status: "success", message: "Listing updated." };
}

export async function deleteListingAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const idParsed = z.string().uuid().safeParse(id);
  if (!idParsed.success) {
    return { ok: false, error: "Invalid listing ID." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const { error } = await supabase
    .from("listings")
    .delete()
    .eq("id", idParsed.data);

  if (error) {
    return { ok: false, error: "Could not delete listing." };
  }

  revalidatePath("/listings");
  return { ok: true };
}
