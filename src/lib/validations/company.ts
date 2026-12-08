import { z } from "zod";

export const companySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters")
    .max(120, "Company name must be 120 characters or fewer"),
  industry: z
    .string()
    .trim()
    .max(100, "Industry must be 100 characters or fewer")
    .optional()
    .or(z.literal("")),
  website: z
    .string()
    .trim()
    .url("Enter a valid URL (including https://)")
    .optional()
    .or(z.literal("")),
});

export type CompanyInput = z.infer<typeof companySchema>;
