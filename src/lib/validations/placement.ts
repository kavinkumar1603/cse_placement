import { z } from "zod";

export const PACKAGE_UNITS = ["LPA", "INR", "Stipend/mo"] as const;
export const OFFER_TYPES = [
  "Full Time",
  "Internship + PPO",
  "Internship",
  "Dream",
  "Super Dream",
] as const;

export const offerFormSchema = z
  .object({
    studentId: z.string().uuid("Select a student"),
    companyId: z.string().trim(),
    newCompanyName: z.string().trim().max(120, "Company name is too long"),
    packageAmount: z
      .string()
      .trim()
      .refine(
        (val) => {
          if (val === "") return true;
          const num = Number(val);
          return !Number.isNaN(num) && num >= 0;
        },
        { message: "Package amount must be 0 or greater" }
      ),
    packageUnit: z.enum(PACKAGE_UNITS),
    offerType: z.string().trim().min(1, "Offer type is required").max(60),
    offerDate: z.string().trim(),
    internshipDuration: z.string().trim().max(80),
    startDate: z.string().trim(),
    endDate: z.string().trim(),
    stipend: z.string().trim().max(60),
  })
  .refine((data) => Boolean(data.companyId) || Boolean(data.newCompanyName), {
    message: "Select an existing company or enter a new company name",
    path: ["companyId"],
  });

export type OfferFormInput = z.infer<typeof offerFormSchema>;
