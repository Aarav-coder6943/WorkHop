import { ApiError, created, enforceRateLimit, handler, readBody } from "@/lib/api";
import { isDemoMode, startSession } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { resolveLocation } from "@/lib/location";
import { hashPassword } from "@/lib/password";
import { registerSchema } from "@/lib/validation";

export const POST = handler(async (request) => {
  enforceRateLimit(request, "register", 12, 60_000);
  const input = await readBody(request, registerSchema);
  const store = getStore();

  if (store.getUserByEmail(input.email)) {
    throw new ApiError(
      409,
      "An account with this email already exists. Try signing in instead.",
    );
  }

  const user = store.createUser({
    email: input.email,
    passwordHash: hashPassword(input.password),
    role: input.role,
  });

  if (input.role === "candidate") {
    const current = resolveLocation(input.currentCityId);
    if (!current) {
      store.deleteUser(user.id);
      throw new ApiError(400, "Choose a valid location from the suggestions");
    }
    const preferred =
      resolveLocation(input.preferredCityId ?? input.currentCityId) ?? current;
    store.upsertCandidateProfile(user.id, {
      fullName: input.fullName,
      profession: input.profession,
      experienceLevel: input.experienceLevel,
      yearsExperience: input.yearsExperience ?? 0,
      currentCity: current.city,
      currentGeo: { lat: current.lat, lng: current.lng },
      preferredLocation: preferred.city,
      preferredGeo: { lat: preferred.lat, lng: preferred.lng },
      onboardingComplete: false,
    });
  } else {
    const location = resolveLocation(input.cityId);
    if (!location) {
      store.deleteUser(user.id);
      throw new ApiError(400, "Choose a valid location from the suggestions");
    }
    const company = store.createCompany({
      ownerUserId: user.id,
      name: input.companyName,
      legalName: input.companyName,
      description: "",
      website: input.website ?? "",
      industry: input.industry ?? "",
      size: "",
      city: location.city,
      country: location.country,
      lat: location.lat,
      lng: location.lng,
    });
    store.upsertEmployerProfile(user.id, {
      fullName: input.fullName,
      jobTitle: input.jobTitle ?? "",
      companyId: company.id,
    });
  }

  await startSession(user);
  return created({
    user: { id: user.id, email: user.email, role: user.role },
    mode: isDemoMode() ? "demo" : "live",
  });
});
