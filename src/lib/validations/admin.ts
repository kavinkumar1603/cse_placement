import { z } from "zod";

export const inviteStaffSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["coordinator", "admin"]),
});

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or less"),
  role: z.enum(["coordinator", "admin"]),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const toggleStaffActiveSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  isActive: z.boolean(),
});

export const changeStaffRoleSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  role: z.enum(["admin", "coordinator"]),
});

export const createBatchSchema = z.object({
  batchYear: z.coerce
    .number()
    .int("Batch year must be a whole number")
    .min(2020, "Batch year must be 2020 or later")
    .max(2100, "Batch year must be 2100 or earlier"),
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;

export const setActiveBatchSchema = z.object({
  batchId: z.string().uuid("Invalid batch ID"),
});

export const clearPortalDataSchema = z.object({
  batchId: z.string().uuid("Invalid batch ID"),
  confirmationText: z.string().trim().min(1, "Confirmation phrase is required"),
});
