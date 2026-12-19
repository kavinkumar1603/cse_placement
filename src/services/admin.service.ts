import { dbFailure, UserFacingError } from "@/lib/errors";
import { invalidateStaffProfileCache } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isMissingRpcError } from "@/lib/supabase/rpc";
import {
  createStaffSchema,
  inviteStaffSchema,
  type CreateStaffInput,
  type InviteStaffInput,
} from "@/lib/validations/admin";
import type { StaffProfile, StaffRole } from "@/types/auth";
import { invalidateActiveBatchCache, type BatchRecord } from "@/services/batch.service";

export async function listStaffProfiles(): Promise<StaffProfile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }
  return data;
}

export async function inviteStaffUser(
  input: InviteStaffInput,
  actorId: string
): Promise<void> {
  const parsed = inviteStaffSchema.parse(input);
  const supabase = await createClient();
  const normalizedEmail = parsed.email.toLowerCase();

  // Emails are stored lower-cased, so an exact match is both correct and safe
  // (`ilike` would treat `_` / `%` in an address as wildcards).
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (existingProfile) {
    throw new UserFacingError("A staff account with this email already exists.");
  }

  const adminClient = createAdminClient();
  const { data: invited, error: inviteError } =
    await adminClient.auth.admin.inviteUserByEmail(normalizedEmail, {
      data: { full_name: parsed.fullName },
    });

  if (inviteError || !invited.user) {
    throw new UserFacingError(
      inviteError?.message ?? "Unable to send Supabase Auth invitation."
    );
  }

  const { error: profileError } = await adminClient.from("profiles").upsert(
    {
      id: invited.user.id,
      full_name: parsed.fullName,
      email: normalizedEmail,
      role: parsed.role,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    // Roll back the auth user so the invite can be retried cleanly.
    await adminClient.auth.admin.deleteUser(invited.user.id).catch(() => undefined);
    throw dbFailure(profileError, "Unable to create the staff profile. Please try again.");
  }

  invalidateStaffProfileCache(invited.user.id);

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "staff.invite",
    entity_type: "profiles",
    entity_id: invited.user.id,
    details: { email: normalizedEmail, role: parsed.role },
  });
}

export async function createStaffUser(
  input: CreateStaffInput,
  actorId: string
): Promise<void> {
  const parsed = createStaffSchema.parse(input);
  const supabase = await createClient();
  const normalizedEmail = parsed.email.toLowerCase();

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (existingProfile) {
    throw new UserFacingError("A staff account with this email already exists.");
  }

  const adminClient = createAdminClient();
  const { data: created, error: createError } =
    await adminClient.auth.admin.createUser({
      email: normalizedEmail,
      password: parsed.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.fullName },
    });

  if (createError || !created.user) {
    throw new UserFacingError(
      createError?.message ?? "Unable to create Supabase Auth user."
    );
  }

  const { error: profileError } = await adminClient.from("profiles").upsert(
    {
      id: created.user.id,
      full_name: parsed.fullName,
      email: normalizedEmail,
      role: parsed.role,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    await adminClient.auth.admin.deleteUser(created.user.id).catch(() => undefined);
    throw dbFailure(profileError, "User created in Auth, but failed to create staff profile.");
  }

  invalidateStaffProfileCache(created.user.id);

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "staff.create",
    entity_type: "profiles",
    entity_id: created.user.id,
    details: { email: normalizedEmail, role: parsed.role },
  });
}

export async function setStaffActive(
  staffId: string,
  isActive: boolean,
  actorId: string
): Promise<void> {
  if (staffId === actorId && !isActive) {
    throw new UserFacingError("You cannot deactivate your own admin account.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", staffId);

  if (error) {
    throw dbFailure(error, "Unable to update staff status.");
  }

  invalidateStaffProfileCache(staffId);

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: isActive ? "staff.reactivate" : "staff.deactivate",
    entity_type: "profiles",
    entity_id: staffId,
    details: { is_active: isActive },
  });
}

export async function changeStaffRole(
  staffId: string,
  role: StaffRole,
  actorId: string
): Promise<void> {
  if (staffId === actorId && role !== "admin") {
    throw new UserFacingError("You cannot remove your own admin access.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", staffId);

  if (error) {
    throw dbFailure(error, "Unable to update staff role.");
  }

  invalidateStaffProfileCache(staffId);

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "staff.role_change",
    entity_type: "profiles",
    entity_id: staffId,
    details: { role },
  });
}

export async function listBatches(): Promise<BatchRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("batches")
    .select("id, batch_year, department, is_active, created_at, updated_at")
    .order("batch_year", { ascending: false });

  if (error || !data) {
    return [];
  }
  return data;
}

export async function createBatch(batchYear: number, actorId: string): Promise<void> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("batches")
    .select("id")
    .eq("batch_year", batchYear)
    .maybeSingle();

  if (existing) {
    throw new UserFacingError(`Batch ${batchYear} already exists.`);
  }

  const { data, error } = await supabase
    .from("batches")
    .insert({ batch_year: batchYear, department: "CSE", is_active: false })
    .select("id")
    .single();

  if (error || !data) {
    throw dbFailure(error, "Unable to create batch.");
  }

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "batch.create",
    entity_type: "batches",
    entity_id: data.id,
    details: { batch_year: batchYear },
  });
}

export async function setActiveBatch(batchId: string, actorId: string): Promise<void> {
  const supabase = await createClient();

  const { error: rpcError } = await supabase.rpc("set_active_batch", {
    p_batch_id: batchId,
    p_actor_id: actorId,
  });

  if (!rpcError) {
    invalidateActiveBatchCache();
    return;
  }

  if (!isMissingRpcError(rpcError)) {
    throw dbFailure(rpcError, "Unable to activate selected batch.");
  }

  const { error: clearError } = await supabase
    .from("batches")
    .update({ is_active: false })
    .eq("is_active", true);

  if (clearError) {
    throw dbFailure(clearError, "Unable to switch active batch.");
  }

  const { error: setError } = await supabase
    .from("batches")
    .update({ is_active: true })
    .eq("id", batchId);

  if (setError) {
    throw dbFailure(setError, "Unable to activate selected batch.");
  }

  invalidateActiveBatchCache();

  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: "batch.set_active",
    entity_type: "batches",
    entity_id: batchId,
    details: { is_active: true },
  });
}

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

export async function clearAllPortalData(
  batchId: string,
  confirmationText: string,
  actorId: string
): Promise<void> {
  const adminClient = createAdminClient();

  const { data: batch, error: batchError } = await adminClient
    .from("batches")
    .select("id, batch_year")
    .eq("id", batchId)
    .maybeSingle();

  if (batchError || !batch) {
    throw new UserFacingError("Selected batch was not found.");
  }

  const expectedPhrase = `cse-placement-batch${batch.batch_year}`;
  if (confirmationText.trim() !== expectedPhrase) {
    throw new UserFacingError(`Confirmation phrase must match "${expectedPhrase}" exactly.`);
  }

  const tablesInOrder = [
    "round_results_history",
    "drive_applications",
    "drive_required_domains",
    "recruitment_rounds",
    "recruitment_drives",
    "student_domains",
    "placement_offers",
    "student_status",
    "student_academics",
    "students",
    "companies",
    "import_errors",
    "import_batches",
    "audit_logs",
  ] as const;

  for (const table of tablesInOrder) {
    const { error } = await adminClient.from(table).delete().neq("id", ZERO_UUID);
    if (error) {
      throw dbFailure(error, `Failed while clearing ${table}.`);
    }
  }

  await adminClient.from("audit_logs").insert({
    actor_id: actorId,
    action: "portal.clear_all_data",
    entity_type: "batches",
    entity_id: batch.id,
    details: { batch_year: batch.batch_year, confirmed_with: expectedPhrase },
  });
}
