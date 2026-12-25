import type { Section } from "@/constants";
import { createClient } from "@/lib/supabase/server";
import { escapeLikePattern } from "@/lib/security/sanitize";
import { offerFormSchema, type OfferFormInput } from "@/lib/validations/placement";
import { dbFailure, UserFacingError } from "@/lib/errors";

export interface PlacedOfferItem {
  offerId: string;
  companyId: string;
  companyName: string;
  packageAmount: number | null;
  packageUnit: string;
  packageRaw: string | null;
  offerType: string;
  offerDate: string | null;
  isPrimary: boolean;
  internshipDuration: string | null;
  startDate: string | null;
  endDate: string | null;
  stipend: string | null;
}

export interface PlacedStudentRow {
  studentId: string;
  registerNo: string;
  rollNo: string | null;
  name: string;
  category: string | null;
  section: Section;
  mobileNo: string | null;
  /** True when a Drive document link is stored server-side. Raw URLs never leave the server. */
  hasDocuments: boolean;
  offers: PlacedOfferItem[];
}

export interface OfferFormOptions {
  students: Array<{
    id: string;
    registerNo: string;
    rollNo: string | null;
    name: string;
    section: Section;
  }>;
  companies: Array<{
    id: string;
    name: string;
  }>;
}

async function resolveCompanyId(
  companyId: string,
  newCompanyName: string
): Promise<string> {
  if (companyId) {
    return companyId;
  }

  const trimmed = newCompanyName.trim();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .ilike("name", escapeLikePattern(trimmed))
    .limit(1)
    .maybeSingle();

  if (existing) {
    return existing.id;
  }

  const { data: created, error } = await supabase
    .from("companies")
    .insert({ name: trimmed })
    .select("id")
    .single();

  if (error || !created) {
    throw dbFailure(error, "Unable to create company.");
  }

  return created.id;
}

export async function listOfferFormOptions(batchId: string): Promise<OfferFormOptions> {
  const supabase = await createClient();
  const [studentsRes, companiesRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, register_no, roll_no, name, section")
      .eq("batch_id", batchId)
      .order("section", { ascending: true })
      .order("register_no", { ascending: true }),
    supabase.from("companies").select("id, name").order("name", { ascending: true }),
  ]);

  return {
    students: (studentsRes.data ?? []).map((s) => ({
      id: s.id,
      registerNo: s.register_no,
      rollNo: s.roll_no,
      name: s.name,
      section: s.section,
    })),
    companies: companiesRes.data ?? [],
  };
}

export async function listPlacedStudentsWithOffers(
  batchId: string
): Promise<PlacedStudentRow[]> {
  const supabase = await createClient();

  const [studentsRes, offersRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id, register_no, roll_no, name, category, section, mobile_no, drive_folder_url, student_status!inner(status)"
      )
      .eq("batch_id", batchId)
      .eq("student_status.status", "placed")
      .order("section", { ascending: true })
      .order("register_no", { ascending: true }),
    supabase
      .from("placement_offers")
      .select(
        "id, student_id, company_id, package_amount, package_unit, package_raw, role_title, offer_date, is_primary, companies(name), internships(duration, start_date, end_date, stipend)"
      )
      .eq("batch_id", batchId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: true }),
  ]);

  let studentRows: Array<{
    id: string;
    register_no: string;
    roll_no: string | null;
    name: string;
    category: string | null;
    section: Section;
    mobile_no: string | null;
    drive_folder_url?: string | null;
  }> = [];

  if (studentsRes.error) {
    // Graceful fallback if migration 013_student_drive_folder_url.sql has not been applied yet.
    const fallbackRes = await supabase
      .from("students")
      .select(
        "id, register_no, roll_no, name, category, section, mobile_no, student_status!inner(status)"
      )
      .eq("batch_id", batchId)
      .eq("student_status.status", "placed")
      .order("section", { ascending: true })
      .order("register_no", { ascending: true });
    if (fallbackRes.error || !fallbackRes.data) {
      return [];
    }
    studentRows = fallbackRes.data;
  } else if (studentsRes.data) {
    studentRows = studentsRes.data;
  } else {
    return [];
  }

  const offersByStudent = new Map<string, PlacedOfferItem[]>();
  for (const offer of offersRes.data ?? []) {
    const company = Array.isArray(offer.companies) ? offer.companies[0] : offer.companies;
    const intern = Array.isArray(offer.internships) ? offer.internships[0] : offer.internships;
    const list = offersByStudent.get(offer.student_id) ?? [];
    list.push({
      offerId: offer.id,
      companyId: offer.company_id,
      companyName: company?.name ?? "—",
      packageAmount: offer.package_amount,
      packageUnit: offer.package_unit,
      packageRaw: offer.package_raw,
      offerType: offer.role_title ?? "Full Time",
      offerDate: offer.offer_date,
      isPrimary: offer.is_primary,
      internshipDuration: intern?.duration ?? null,
      startDate: intern?.start_date ?? null,
      endDate: intern?.end_date ?? null,
      stipend: intern?.stipend ?? null,
    });
    offersByStudent.set(offer.student_id, list);
  }

  return studentRows.map((s) => ({
    studentId: s.id,
    registerNo: s.register_no,
    rollNo: s.roll_no,
    name: s.name,
    category: s.category,
    section: s.section,
    mobileNo: s.mobile_no,
    hasDocuments: Boolean(s.drive_folder_url && s.drive_folder_url.trim()),
    offers: offersByStudent.get(s.id) ?? [],
  }));
}

export async function getStudentDriveFolderUrl(
  batchId: string,
  studentId: string
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("drive_folder_url")
    .eq("id", studentId)
    .eq("batch_id", batchId)
    .maybeSingle();
  if (error || !data) return null;
  const val = (data as { drive_folder_url?: string | null }).drive_folder_url;
  return val && val.trim() ? val.trim() : null;
}

export async function updateStudentDriveFolderUrl(
  batchId: string,
  studentId: string,
  driveFolderUrl: string | null,
  actorId: string
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({ drive_folder_url: driveFolderUrl })
    .eq("id", studentId)
    .eq("batch_id", batchId);

  if (error) {
    if (error.message?.includes("drive_folder_url")) {
      throw new UserFacingError(
        "Database column drive_folder_url is missing. Please run supabase/migrations/013_student_drive_folder_url.sql in Supabase SQL Editor."
      );
    }
    throw dbFailure(error, "Unable to save Google Drive folder link.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "UPDATE",
    entity_type: "students",
    entity_id: studentId,
    details: {
      field: "drive_folder_url",
      has_link: Boolean(driveFolderUrl),
    },
  });
}

export async function createOffer(
  batchId: string,
  input: OfferFormInput,
  actorId: string
): Promise<string> {
  const parsed = offerFormSchema.parse(input);
  const supabase = await createClient();
  const resolvedCompanyId = await resolveCompanyId(parsed.companyId, parsed.newCompanyName);

  // Prevent exact duplicate offer (student + company + offer type)
  const { data: existingOffers } = await supabase
    .from("placement_offers")
    .select("id, role_title")
    .eq("batch_id", batchId)
    .eq("student_id", parsed.studentId)
    .eq("company_id", resolvedCompanyId);

  const duplicate = (existingOffers ?? []).some(
    (o) => (o.role_title ?? "Full Time").toLowerCase() === parsed.offerType.toLowerCase()
  );
  if (duplicate) {
    throw new UserFacingError("An offer for this student, company, and offer type already exists.");
  }

  const { count: priorOfferCount } = await supabase
    .from("placement_offers")
    .select("id", { count: "exact", head: true })
    .eq("batch_id", batchId)
    .eq("student_id", parsed.studentId);

  const numericAmount =
    parsed.packageAmount !== "" ? Number(parsed.packageAmount) : null;
  const packageRaw =
    numericAmount !== null ? `${numericAmount} ${parsed.packageUnit}` : null;

  const { data: offer, error: offerError } = await supabase
    .from("placement_offers")
    .insert({
      student_id: parsed.studentId,
      company_id: resolvedCompanyId,
      batch_id: batchId,
      package_amount: numericAmount,
      package_unit: parsed.packageUnit,
      package_raw: packageRaw,
      offer_date: parsed.offerDate || null,
      role_title: parsed.offerType,
      is_primary: (priorOfferCount ?? 0) === 0,
      created_by: actorId,
    })
    .select("id")
    .single();

  if (offerError || !offer) {
    throw dbFailure(offerError, "Unable to create placement offer.");
  }

  const hasInternship =
    Boolean(parsed.internshipDuration) ||
    Boolean(parsed.startDate) ||
    Boolean(parsed.endDate) ||
    Boolean(parsed.stipend);

  if (hasInternship) {
    await supabase.from("internships").insert({
      student_id: parsed.studentId,
      company_id: resolvedCompanyId,
      offer_id: offer.id,
      duration: parsed.internshipDuration || null,
      start_date: parsed.startDate || null,
      end_date: parsed.endDate || null,
      stipend: parsed.stipend || null,
    });
  }

  // Ensure student status is set to placed
  await supabase.from("student_status").upsert(
    {
      student_id: parsed.studentId,
      status: "placed",
      remarks: "Offer recorded",
      updated_by: actorId,
    },
    { onConflict: "student_id" }
  );

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "offer.create",
    entity_type: "placement_offers",
    entity_id: offer.id,
    details: { student_id: parsed.studentId, company_id: resolvedCompanyId },
  });

  return offer.id;
}

export async function updateOffer(
  batchId: string,
  offerId: string,
  input: OfferFormInput,
  actorId: string
): Promise<void> {
  const parsed = offerFormSchema.parse(input);
  const supabase = await createClient();

  // The offer's owner is authoritative: never trust the client-supplied
  // studentId, otherwise the duplicate check and the internship record could
  // be attributed to a different student than the offer being edited.
  const { data: currentOffer } = await supabase
    .from("placement_offers")
    .select("id, student_id")
    .eq("id", offerId)
    .eq("batch_id", batchId)
    .maybeSingle();

  if (!currentOffer) {
    throw new UserFacingError("Offer not found in the active batch.");
  }
  if (currentOffer.student_id !== parsed.studentId) {
    throw new UserFacingError("An offer cannot be moved to a different student.");
  }

  const resolvedCompanyId = await resolveCompanyId(parsed.companyId, parsed.newCompanyName);

  const { data: existingOffers } = await supabase
    .from("placement_offers")
    .select("id, role_title")
    .eq("batch_id", batchId)
    .eq("student_id", currentOffer.student_id)
    .eq("company_id", resolvedCompanyId)
    .neq("id", offerId);

  const duplicate = (existingOffers ?? []).some(
    (o) => (o.role_title ?? "Full Time").toLowerCase() === parsed.offerType.toLowerCase()
  );
  if (duplicate) {
    throw new UserFacingError("An offer for this student, company, and offer type already exists.");
  }

  const numericAmount =
    parsed.packageAmount !== "" ? Number(parsed.packageAmount) : null;
  const packageRaw =
    numericAmount !== null ? `${numericAmount} ${parsed.packageUnit}` : null;

  const { error: updateError } = await supabase
    .from("placement_offers")
    .update({
      company_id: resolvedCompanyId,
      package_amount: numericAmount,
      package_unit: parsed.packageUnit,
      package_raw: packageRaw,
      offer_date: parsed.offerDate || null,
      role_title: parsed.offerType,
    })
    .eq("id", offerId);

  if (updateError) {
    throw dbFailure(updateError, "Unable to update placement offer.");
  }

  const hasInternship =
    Boolean(parsed.internshipDuration) ||
    Boolean(parsed.startDate) ||
    Boolean(parsed.endDate) ||
    Boolean(parsed.stipend);

  const { data: existingInternship } = await supabase
    .from("internships")
    .select("id")
    .eq("offer_id", offerId)
    .maybeSingle();

  if (hasInternship) {
    if (existingInternship) {
      await supabase
        .from("internships")
        .update({
          company_id: resolvedCompanyId,
          duration: parsed.internshipDuration || null,
          start_date: parsed.startDate || null,
          end_date: parsed.endDate || null,
          stipend: parsed.stipend || null,
        })
        .eq("id", existingInternship.id);
    } else {
      await supabase.from("internships").insert({
        student_id: parsed.studentId,
        company_id: resolvedCompanyId,
        offer_id: offerId,
        duration: parsed.internshipDuration || null,
        start_date: parsed.startDate || null,
        end_date: parsed.endDate || null,
        stipend: parsed.stipend || null,
      });
    }
  } else if (existingInternship) {
    await supabase.from("internships").delete().eq("id", existingInternship.id);
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "offer.update",
    entity_type: "placement_offers",
    entity_id: offerId,
    details: { company_id: resolvedCompanyId },
  });
}

export async function deleteOffer(offerId: string, actorId: string): Promise<void> {
  const supabase = await createClient();

  const { data: offer } = await supabase
    .from("placement_offers")
    .select("id, student_id, batch_id, is_primary")
    .eq("id", offerId)
    .maybeSingle();

  if (!offer) {
    throw new UserFacingError("Offer not found.");
  }

  // `internships.offer_id` is ON DELETE SET NULL, so capture the linked rows
  // first, delete the offer, and only then remove them. Deleting internships
  // first would lose data if the offer delete were rejected.
  const { data: linkedInternships } = await supabase
    .from("internships")
    .select("id")
    .eq("offer_id", offerId);

  const { data: deletedRows, error } = await supabase
    .from("placement_offers")
    .delete()
    .eq("id", offerId)
    .select("id");
  if (error || !deletedRows || deletedRows.length === 0) {
    throw dbFailure(error, "Unable to delete placement offer.");
  }

  const internshipIds = (linkedInternships ?? []).map((i) => i.id);
  if (internshipIds.length > 0) {
    await supabase.from("internships").delete().in("id", internshipIds);
  }

  const { data: remainingOffers } = await supabase
    .from("placement_offers")
    .select("id, is_primary")
    .eq("batch_id", offer.batch_id)
    .eq("student_id", offer.student_id)
    .order("created_at", { ascending: true });

  const remaining = remainingOffers ?? [];
  if (offer.is_primary && remaining.length > 0 && !remaining.some((o) => o.is_primary)) {
    // Keep exactly one primary offer: promote the earliest remaining one.
    await supabase
      .from("placement_offers")
      .update({ is_primary: true })
      .eq("id", remaining[0].id);
  }

  if (remaining.length === 0) {
    await supabase
      .from("student_status")
      .update({
        status: "non_placed",
        remarks: "All placement offers removed",
        updated_by: actorId,
      })
      .eq("student_id", offer.student_id);
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "offer.delete",
    entity_type: "placement_offers",
    entity_id: offerId,
    details: { student_id: offer.student_id },
  });
}
