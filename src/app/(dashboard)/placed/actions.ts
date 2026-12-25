"use server";

import { toPublicErrorMessage } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { CACHE_TAGS, revalidatePlacementCaches } from "@/lib/cache/tags";
import {
  getGoogleDriveFolderOpenUrl,
  parseGoogleDriveResource,
  serializeStudentDocuments,
  type StudentDocumentItem,
} from "@/lib/google-drive";
import { requireAdmin, requireStaff } from "@/lib/permissions";
import { offerFormSchema, type OfferFormInput } from "@/lib/validations/placement";
import { isUuid } from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import {
  createOffer,
  deleteOffer,
  listOfferFormOptions,
  updateOffer,
  updateStudentDriveFolderUrl,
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

export async function updateStudentDriveFolderUrlAction(
  studentId: string,
  rawUrl: string
): Promise<OfferActionResult<{ hasDocuments: boolean }>> {
  const staff = await requireStaff();
  if (!isUuid(studentId)) {
    return { success: false, error: "Invalid student ID." };
  }

  const trimmed = rawUrl.trim();
  let normalized: string | null = null;
  if (trimmed) {
    normalized = getGoogleDriveFolderOpenUrl(trimmed);
    if (!normalized) {
      return {
        success: false,
        error:
          "Please paste a valid Google Drive folder or file URL (drive.google.com/drive/folders/... or drive.google.com/file/d/...).",
      };
    }
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  try {
    await updateStudentDriveFolderUrl(
      activeBatch.id,
      studentId,
      normalized,
      staff.userId
    );
    revalidatePath("/placed");
    revalidatePath("/master-data");
    return { success: true, data: { hasDocuments: Boolean(normalized) } };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to save Drive folder link."),
    };
  }
}

export async function saveStudentDocumentsAction(
  studentId: string,
  documents: StudentDocumentItem[]
): Promise<OfferActionResult<{ driveFolderUrl: string | null }>> {
  const staff = await requireStaff();
  if (!isUuid(studentId)) {
    return { success: false, error: "Invalid student ID." };
  }

  if (!Array.isArray(documents) || documents.length > 20) {
    return {
      success: false,
      error: "You can attach up to 20 documents per student.",
    };
  }

  const normalizedDocs: StudentDocumentItem[] = [];
  for (let i = 0; i < documents.length; i += 1) {
    const item = documents[i];
    const label = typeof item?.label === "string" ? item.label.trim() : "";
    const rawUrl = typeof item?.url === "string" ? item.url.trim() : "";
    if (!label) {
      return {
        success: false,
        error: "Please give each document a name (e.g., Resume, Image, Offer Letter).",
      };
    }
    if (label.length > 60) {
      return {
        success: false,
        error: "Document name must be 60 characters or fewer.",
      };
    }
    const resource = parseGoogleDriveResource(rawUrl);
    if (!resource) {
      return {
        success: false,
        error: `"${label}" has an invalid Google Drive link.`,
      };
    }
    normalizedDocs.push({
      id:
        typeof item?.id === "string" && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `doc-${Date.now()}-${i}`,
      label,
      url: resource.openUrl,
    });
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return { success: false, error: "No active batch configured." };
  }

  const serialized = serializeStudentDocuments(normalizedDocs);
  try {
    await updateStudentDriveFolderUrl(
      activeBatch.id,
      studentId,
      serialized,
      staff.userId
    );
    revalidatePath("/placed");
    revalidatePath("/master-data");
    return { success: true, data: { driveFolderUrl: serialized } };
  } catch (err) {
    return {
      success: false,
      error: toPublicErrorMessage(err, "Failed to save student documents."),
    };
  }
}
