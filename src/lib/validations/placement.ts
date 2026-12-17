import { z } from "zod";

export const PACKAGE_UNITS = ["LPA", "INR", "Stipend/mo"] as const;
export const OFFER_TYPES = [
  "Full Time",
  "Internship + PPO",
  "Internship",
  "Dream",
  "Super Dream",
] as const;

const optionalIsoDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((val) => val === "" || isValidIsoDate(val), {
      message: `${label} must be a valid date`,
    });

function isValidIsoDate(val: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const offerFormSchema = z
  .object({
    studentId: z.string().uuid("Select a student"),
    companyId: z
      .string()
      .trim()
      .refine((val) => val === "" || z.string().uuid().safeParse(val).success, {
        message: "Select a valid company",
      }),
    newCompanyName: z.string().trim().max(120, "Company name is too long"),
    packageAmount: z
      .string()
      .trim()
      .refine(
        (val) => {
          if (val === "") return true;
          const num = Number(val);
          return Number.isFinite(num) && num >= 0 && num <= 100_000_000;
        },
        { message: "Package amount must be 0 or greater" }
      ),
    packageUnit: z.enum(PACKAGE_UNITS),
    offerType: z.string().trim().min(1, "Offer type is required").max(60),
    offerDate: optionalIsoDate("Offer date"),
    internshipDuration: z.string().trim().max(80),
    startDate: optionalIsoDate("Start date"),
    endDate: optionalIsoDate("End date"),
    stipend: z.string().trim().max(60),
  })
  .refine((data) => Boolean(data.companyId) || Boolean(data.newCompanyName), {
    message: "Select an existing company or enter a new company name",
    path: ["companyId"],
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: "End date cannot be before the start date",
    path: ["endDate"],
  });

export type OfferFormInput = z.infer<typeof offerFormSchema>;
