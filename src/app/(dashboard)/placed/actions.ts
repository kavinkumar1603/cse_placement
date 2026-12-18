"use server";

import { toPublicErrorMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import { requireAdmin, requireStaff } from "@/lib/permissions";
import { offerFormSchema, type OfferFormInput } from "@/lib/validations/placement";
import { isUuid } from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import {
  createOffer,
  deleteOffer,
  listOfferFormOptions,
  updateOffer,
  type OfferFormOptions,
} from "@/services/placement.service";

export interface OfferActionResult<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

export async function getOfferFormOptionsAction(): Promise<
  OfferActionResult<OfferFormOptions>
> {
  await requireStaff();
  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: true, data: { students: [], companies: [] } };
  }
  const options = await listOfferFormOptions(activeBatch.id);
  return { success: true, data: options };
}

function revalidatePlacementRoutes() {
  revalidatePlacementCaches([
    CACHE_TAGS.dashboard,
    CACHE_TAGS.statistics,
    CACHE_TAGS.domains,
    CACHE_TAGS.recruitment,
  ]);
  revalidatePath("/placed");
  revalidatePath("/non-placed");
  revalidatePath("/not-interested");
  revalidatePath("/japanese-training");
  revalidatePath("/master-data");
  revalidatePath("/domains");
  revalidatePath("/cgpa");
  revalidatePath("/recruitment");
  revalidatePath("/company-round-sheet");
  revalidatePath("/dashboard");
}

export async function createOfferAction(input: OfferFormInput): Promise<OfferActionResult> {
  const staff = await requireStaff();
  const parsed = offerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please check the offer details.",
    };
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  try {
    await createOffer(activeBatch.id, parsed.data, staff.userId);
    revalidatePlacementRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to create offer."),
    };
  }
}

export async function updateOfferAction(
  offerId: string,
  input: OfferFormInput
): Promise<OfferActionResult> {
  const staff = await requireStaff();
  if (!isUuid(offerId)) {
    return { success: false, error: "Invalid offer ID." };
  }

  const parsed = offerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please check the offer details.",
    };
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  try {
    await updateOffer(activeBatch.id, offerId, parsed.data, staff.userId);
    revalidatePlacementRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to update offer."),
    };
  }
}

export async function deleteOfferAction(offerId: string): Promise<OfferActionResult> {
  const admin = await requireAdmin();
  if (!isUuid(offerId)) {
    return { success: false, error: "Invalid offer ID." };
  }

  try {
    await deleteOffer(offerId, admin.userId);
    revalidatePlacementRoutes();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to delete offer."),
    };
  }
}
