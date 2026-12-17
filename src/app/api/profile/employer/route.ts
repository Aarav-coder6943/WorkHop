import { z } from "zod";

import { apiRole, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { companySchema, candidateProfileSchema } from "@/lib/validation";

const employerPatchSchema = z.object({
  profile: candidateProfileSchema
    .pick({ fullName: true })
    .extend({ jobTitle: z.string().trim().max(120).optional() })
    .partial()
    .optional(),
  company: companySchema.optional(),
});

/** GET /api/profile/employer — employer contact details + company record. */
export const GET = handler(async () => {
  const user = await apiRole("employer");
  const store = getStore();
  const employer = store.getEmployerProfile(user.id);
  const company = store.getCompanyByOwner(user.id);
  return ok({ user, employer, company, role: user.role });
});

/** PATCH /api/profile/employer — update contact details and company profile. */
export const PATCH = handler(async (request) => {
  const user = await apiRole("employer");
  const input = await readBody(request, employerPatchSchema);
  const store = getStore();

  const company = store.getCompanyByOwner(user.id);
  let updatedCompany = company;
  if (company && input.company && Object.keys(input.company).length > 0) {
    updatedCompany = store.updateCompany(company.id, input.company);
  }

  const employer = store.upsertEmployerProfile(user.id, input.profile ?? {});
  return ok({ employer, company: updatedCompany });
});
