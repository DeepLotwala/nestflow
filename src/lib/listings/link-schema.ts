import { z } from "zod";

export const linkListingSchema = z
  .object({
    leadId: z.string().uuid("Invalid lead ID."),
    listingId: z.string().uuid("Select a valid listing."),
  })
  .strict();
