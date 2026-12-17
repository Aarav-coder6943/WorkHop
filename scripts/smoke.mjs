/**
 * HTTP smoke test for the WorkHop MVP.
 *
 * Exercises the Definition-of-Done path end to end against a live server:
 *   register candidate -> session -> job search -> filters -> job detail ->
 *   employer creates vacancy -> apply -> application status -> employer review
 *   -> withdraw -> profile edit -> save/unsave.
 *
 * Usage:
 *   npm run dev            (in another terminal)
 *   node scripts/smoke.mjs [baseUrl]
 *
 * Exits non-zero if any check fails, so it is CI-friendly.
 */

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const PASSWORD = "Smoke#12345";
const stamp = Date.now().toString(36);

/**
 * Minimal cookie-jarred HTTP client. Each actor (candidate, employer, anonymous)
 * gets its own instance so one login never clobbers another's session.
 */
class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }

  #cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  #absorb(response) {
    const lines =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];
    for (const line of lines) {
      const [pair] = line.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }

  async request(path, { method = "GET", body, headers = {} } = {}) {
    const response = await fetch(`${BASE}${path}`, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(this.cookies.size ? { cookie: this.#cookieHeader() } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.#absorb(response);
    const text = await response.text();
    let parsed = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { __nonJson: text.slice(0, 200) };
      }
    }
    return { status: response.status, body: parsed };
  }

  /** Assert a 2xx and return the parsed body. */
  async ok(path, init) {
    const { status, body } = await this.request(path, init);
    if (status < 200 || status >= 300) {
      throw new Error(
        `${init?.method ?? "GET"} ${path} -> ${status}: ${JSON.stringify(body)?.slice(0, 300)}`,
      );
    }
    return body;
  }
}

/* ------------------------------ harness ------------------------------ */

let passed = 0;
const failures = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    passed += 1;
    console.log(`  ok   ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL ${name}\n       ${error?.message ?? error}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/* ------------------------------- run --------------------------------- */

console.log(`\nWorkHop smoke test against ${BASE}\n`);

const candidate = new Client("candidate");
const employer = new Client("employer");
const anon = new Client("anonymous");

/* 1. Vendored MapLibre assets (Turbopack cannot bundle maplibre-gl v6). */
console.log("map assets");
for (const file of ["maplibre-gl.mjs", "maplibre-gl-worker.mjs", "maplibre-gl.css"]) {
  await check(`GET /vendor/maplibre/${file}`, async () => {
    const r = await fetch(`${BASE}/vendor/maplibre/${file}`);
    assert(r.ok, `status ${r.status}`);
    const size = (await r.text()).length;
    assert(size > 1000, `unexpectedly small: ${size} bytes`);
    return `${(size / 1024).toFixed(0)} KB`;
  });
}

/* 2. Public pages render. */
console.log("\npages");
for (const path of ["/", "/login", "/register", "/forgot-password"]) {
  await check(`GET ${path}`, async () => {
    const r = await fetch(`${BASE}${path}`);
    assert(r.ok, `status ${r.status}`);
  });
}

await check("GET /map requires a session (redirects)", async () => {
  const r = await fetch(`${BASE}/map`, { redirect: "manual" });
  assert(r.status === 307 || r.status === 308 || r.status === 401,
    `expected a redirect to login, got ${r.status}`);
  return `status ${r.status}`;
});

/* 3. Register both roles. */
console.log("\nauth");
await check("register candidate", async () => {
  const body = await candidate.ok("/api/auth/register", {
    method: "POST",
    body: {
      email: `candidate+${stamp}@workhop.dev`,
      password: PASSWORD,
      fullName: "Sam Smoke",
      role: "candidate",
      profession: "nurse",
      experienceLevel: "mid",
      yearsExperience: 5,
      currentCityId: "bengaluru-in",
    },
  });
  assert(body?.user?.id, `no user id: ${JSON.stringify(body).slice(0, 200)}`);
  return body.user.id;
});

await check("candidate session is authenticated", async () => {
  const body = await candidate.ok("/api/auth/session");
  assert(body?.user?.role === "candidate", `unexpected session: ${JSON.stringify(body).slice(0, 200)}`);
  return body.user.email;
});

await check("register employer", async () => {
  const body = await employer.ok("/api/auth/register", {
    method: "POST",
    body: {
      email: `employer+${stamp}@workhop.dev`,
      password: PASSWORD,
      fullName: "Rita Employer",
      role: "employer",
      companyName: `Smoke Systems ${stamp}`,
      jobTitle: "Head of Nursing",
      cityId: "bengaluru-in",
    },
  });
  assert(body?.user?.id, "no user id");
  return body.user.id;
});

await check("reject a duplicate email", async () => {
  const res = await anon.request("/api/auth/register", {
    method: "POST",
    body: {
      email: `candidate+${stamp}@workhop.dev`,
      password: PASSWORD,
      fullName: "Copy Cat",
      role: "candidate",
      profession: "nurse",
      experienceLevel: "mid",
      currentCityId: "bengaluru-in",
    },
  });
  assert(res.status === 409, `expected 409, got ${res.status}`);
  return `status ${res.status}`;
});

await check("reject a weak password", async () => {
  const res = await anon.request("/api/auth/register", {
    method: "POST",
    body: {
      email: `weak+${stamp}@workhop.dev`,
      password: "abc",
      fullName: "Weak Password",
      role: "candidate",
      profession: "nurse",
      experienceLevel: "mid",
      currentCityId: "bengaluru-in",
    },
  });
  assert(res.status === 400, `expected 400, got ${res.status}`);
  return `status ${res.status}`;
});

await check("reject an unknown location", async () => {
  const res = await anon.request("/api/auth/register", {
    method: "POST",
    body: {
      email: `nowhere+${stamp}@workhop.dev`,
      password: PASSWORD,
      fullName: "Now Here",
      role: "candidate",
      profession: "nurse",
      experienceLevel: "mid",
      currentCityId: "atlantis-xx",
    },
  });
  assert(res.status === 400, `expected 400, got ${res.status}`);
  return `status ${res.status}`;
});

await check("bad password is rejected", async () => {
  const res = await anon.request("/api/auth/login", {
    method: "POST",
    body: { email: `candidate+${stamp}@workhop.dev`, password: "wrong-password-1" },
  });
  assert(res.status === 400 || res.status === 401, `expected 400/401, got ${res.status}`);
  return `status ${res.status}`;
});

/* 4. Job search, filters, match transparency. */
console.log("\njob search");
let jobs = [];
await check("GET /api/jobs returns published vacancies", async () => {
  const body = await anon.ok("/api/jobs?limit=100");
  jobs = body.jobs ?? [];
  assert(Array.isArray(jobs), "jobs is not an array");
  assert(jobs.length > 0, "no vacancies returned");
  return `${jobs.length} of ${body.total}`;
});

await check("every vacancy has a valid, city-level location", async () => {
  for (const job of jobs) {
    assert(job.geo && typeof job.geo.lat === "number" && typeof job.geo.lng === "number",
      `job ${job.id} has no geo`);
    assert(job.geo.lat >= -90 && job.geo.lat <= 90, `job ${job.id} lat out of range`);
    assert(job.geo.lng >= -180 && job.geo.lng <= 180, `job ${job.id} lng out of range`);
    assert(typeof job.city === "string" && job.city.length > 0, `job ${job.id} has no city`);
  }
});

await check("sample vacancies are labelled", async () => {
  const samples = jobs.filter((job) => job.isSample);
  assert(samples.length > 0, "expected at least one labelled sample vacancy");
  return `${samples.length} of ${jobs.length} labelled`;
});

await check("profession filter narrows results", async () => {
  const body = await anon.ok("/api/jobs?profession=nurse&limit=100");
  const filtered = body.jobs ?? [];
  assert(filtered.length > 0, "no nurse vacancies");
  assert(filtered.every((job) => job.profession === "nurse"), "filter leaked other professions");
  return `${filtered.length} nurse jobs`;
});

await check("employment type filter works", async () => {
  const body = await anon.ok("/api/jobs?type=full_time&limit=100");
  assert((body.jobs ?? []).every((job) => job.employmentType === "full_time"),
    "filter leaked other types");
  return `${(body.jobs ?? []).length} full-time`;
});

await check("work mode filter works", async () => {
  const body = await anon.ok("/api/jobs?mode=remote&limit=100");
  assert((body.jobs ?? []).every((job) => job.workMode === "remote"),
    "filter leaked other modes");
  return `${(body.jobs ?? []).length} remote`;
});

await check("salary floor filter works", async () => {
  const body = await anon.ok("/api/jobs?salaryMin=900000&limit=100");
  for (const job of body.jobs ?? []) {
    assert(job.salaryMax === null || job.salaryMax >= 900000,
      `job ${job.id} pays ${job.salaryMax} but passed a 900000 floor`);
  }
  return `${(body.jobs ?? []).length} above the floor`;
});

await check("text search matches", async () => {
  const body = await anon.ok("/api/jobs?q=nurse&limit=100");
  assert((body.jobs ?? []).length > 0, "search for 'nurse' returned nothing");
  return `${(body.jobs ?? []).length} hits`;
});

await check("distance filter respects the origin", async () => {
  const body = await anon.ok(
    "/api/jobs?originLat=12.9716&originLng=77.5946&distanceKm=25&limit=100",
  );
  for (const job of body.jobs ?? []) {
    assert(job.distanceKm === null || job.distanceKm <= 25,
      `job ${job.id} is ${job.distanceKm}km away but passed a 25km filter`);
  }
  return `${(body.jobs ?? []).length} within 25km`;
});

await check("match score always ships with a human explanation", async () => {
  const body = await candidate.ok("/api/jobs?limit=100");
  const scored = (body.jobs ?? []).filter((job) => job.matchScore !== null);
  assert(scored.length > 0, "signed-in candidate got no match scores");
  for (const job of scored) {
    assert(typeof job.matchSummary === "string" && job.matchSummary.length > 0,
      `job ${job.id} has a score but no explanation`);
    assert(["ai", "rule-based"].includes(job.matchSource),
      `job ${job.id} has an unexpected source: ${job.matchSource}`);
  }
  const sample = scored[0];
  return `e.g. ${sample.matchScore} (${sample.matchSource})`;
});

await check("job detail returns the full record", async () => {
  const job = jobs[0];
  const body = await anon.ok(`/api/jobs/${job.id}`);
  assert(body.found !== false, "job not found");
  assert(body.job?.id === job.id, "detail id mismatch");
  assert(typeof body.job.description === "string" && body.job.description.length > 20,
    "job has no description");
  return body.job.title;
});

await check("job detail is personalised for a candidate", async () => {
  const body = await candidate.ok(`/api/jobs/${jobs[0].id}`);
  assert(body.match, "candidate got no match object on the detail endpoint");
  assert(typeof body.match.summary === "string" && body.match.summary.length > 0,
    "match has no explanation");
  return `${body.match.score}: ${body.match.summary.slice(0, 60)}…`;
});

/* 5. Employer publishes a real vacancy the candidate can apply to. */
console.log("\nemployer");
let vacancyId = null;
await check("employer publishes a vacancy", async () => {
  const body = await employer.ok("/api/jobs", {
    method: "POST",
    body: {
      title: "Registered Nurse — Emergency Ward",
      profession: "nurse",
      description:
        "Join our emergency ward team providing direct patient care, triage support and " +
        "documentation across a busy 24-hour department. Shift cover includes nights and weekends.",
      responsibilities: ["Assess patients on arrival", "Administer prescribed medication"],
      requirements: ["Registered nursing qualification", "Two years ward experience"],
      skills: ["Patient care", "Triage", "Vital signs"],
      experienceLevel: "mid",
      minExperienceYears: 2,
      employmentType: "full_time",
      workMode: "onsite",
      cityId: "bengaluru-in",
      salaryMin: 900000,
      salaryMax: 1400000,
      currency: "INR",
      salaryPeriod: "year",
      openings: 2,
      status: "published",
    },
  });
  vacancyId = body?.job?.id;
  assert(vacancyId, `no job id: ${JSON.stringify(body).slice(0, 200)}`);
  return vacancyId;
});

await check("draft vacancies are hidden from the public feed", async () => {
  const body = await employer.ok("/api/jobs", {
    method: "POST",
    body: {
      title: "Draft Nurse Role Not Yet Open",
      profession: "nurse",
      description: "This vacancy stays in draft and must never appear on the map or list view.",
      experienceLevel: "junior",
      minExperienceYears: 0,
      employmentType: "full_time",
      workMode: "onsite",
      cityId: "bengaluru-in",
      status: "draft",
    },
  });
  const res = await anon.request(`/api/jobs/${body.job.id}`);
  assert(res.status === 404 || res.body?.found === false,
    `draft job leaked: ${res.status}`);
  return `status ${res.status}`;
});

await check("candidate can see the new vacancy", async () => {
  const body = await candidate.ok(`/api/jobs/${vacancyId}`);
  assert(body.job.title.includes("Emergency Ward"), "unexpected job");
  assert(body.canApply === true, "candidate should be able to apply");
});

/* 6. Apply. */
console.log("\napplications");
let applicationId = null;
await check("candidate applies", async () => {
  const body = await candidate.ok(`/api/jobs/${vacancyId}/apply`, {
    method: "POST",
    body: {
      coverLetter:
        "Five years of ward experience, current registration, and comfortable with night shifts.",
    },
  });
  applicationId = body?.application?.id;
  assert(applicationId, `no application id: ${JSON.stringify(body).slice(0, 200)}`);
  assert(body.application.status === "submitted",
    `expected submitted, got ${body.application.status}`);
  assert(typeof body.application.matchSummary === "string" && body.application.matchSummary.length > 0,
    "application stored without a match explanation");
  return applicationId;
});

await check("job detail now marks the vacancy as applied", async () => {
  const body = await candidate.ok(`/api/jobs/${vacancyId}`);
  assert(body.canApply === false, "canApply should be false after applying");
  assert(body.application?.id === applicationId, "application not linked to the job");
});

await check("double-apply is refused", async () => {
  const res = await candidate.request(`/api/jobs/${vacancyId}/apply`, {
    method: "POST",
    body: { coverLetter: "Second attempt." },
  });
  assert(res.status === 409, `expected 409, got ${res.status}`);
  return `status ${res.status}`;
});

await check("candidate sees the application in their list", async () => {
  const body = await candidate.ok("/api/applications");
  assert(body.role === "candidate", `unexpected role: ${body.role}`);
  const mine = (body.applications ?? []).find((a) => a.id === applicationId);
  assert(mine, "the application we just created is missing");
  assert(mine.job, "application is missing its job context");
  assert(mine.status === "submitted", `expected submitted, got ${mine.status}`);
  return mine.job.title;
});

await check("employer sees the applicant", async () => {
  const body = await employer.ok(`/api/applications?job=${vacancyId}`);
  assert(body.role === "employer", `unexpected role: ${body.role}`);
  const list = body.applications ?? [];
  const mine = list.find((a) => a.id === applicationId);
  assert(mine, "employer cannot see the application");
  assert(mine.candidate, "application is missing candidate context");
  assert(mine.candidate.fullName === "Sam Smoke", `unexpected candidate: ${mine.candidate.fullName}`);
  return `${list.length} applicant(s)`;
});

await check("employer moves the application through the pipeline", async () => {
  const body = await employer.ok(`/api/applications/${applicationId}`, {
    method: "PATCH",
    body: { status: "shortlisted", note: "Strong ward background — moving to interview." },
  });
  assert(body.application.status === "shortlisted",
    `expected shortlisted, got ${body.application.status}`);
  return body.application.status;
});

await check("candidate sees the new status", async () => {
  const body = await candidate.ok("/api/applications");
  const mine = (body.applications ?? []).find((a) => a.id === applicationId);
  assert(mine.status === "shortlisted", `expected shortlisted, got ${mine.status}`);
  return mine.status;
});

await check("application detail exposes the audit trail", async () => {
  const body = await candidate.ok(`/api/applications/${applicationId}`);
  const events = body.events ?? [];
  assert(events.length > 0, "no status events recorded");
  const last = events[events.length - 1];
  assert(last.toStatus === "shortlisted", `unexpected last event: ${last.toStatus}`);
  return `${events.length} event(s)`;
});

await check("candidate cannot shortlist their own application", async () => {
  const res = await candidate.request(`/api/applications/${applicationId}`, {
    method: "PATCH",
    body: { status: "offer_made" },
  });
  assert(res.status === 403 || res.status === 400,
    `expected 403/400, got ${res.status}`);
  return `status ${res.status}`;
});

await check("candidate can withdraw", async () => {
  const body = await candidate.ok(`/api/applications/${applicationId}`, {
    method: "PATCH",
    body: { status: "withdrawn", note: "Accepted another role." },
  });
  assert(body.application.status === "withdrawn",
    `expected withdrawn, got ${body.application.status}`);
  return body.application.status;
});

await check("a withdrawn application cannot be re-opened", async () => {
  const res = await employer.request(`/api/applications/${applicationId}`, {
    method: "PATCH",
    body: { status: "shortlisted" },
  });
  assert(res.status === 409, `expected 409, got ${res.status}`);
  return `status ${res.status}`;
});

await check("another candidate can still apply afterwards", async () => {
  const second = new Client("second candidate");
  await second.ok("/api/auth/register", {
    method: "POST",
    body: {
      email: `candidate2+${stamp}@workhop.dev`,
      password: PASSWORD,
      fullName: "Mo Second",
      role: "candidate",
      profession: "nurse",
      experienceLevel: "senior",
      yearsExperience: 8,
      currentCityId: "mumbai-in",
    },
  });
  const body = await second.ok(`/api/jobs/${vacancyId}/apply`, {
    method: "POST",
    body: { coverLetter: "Eight years in emergency care across two hospitals." },
  });
  assert(body.application.status === "submitted", "second application not submitted");
  return body.application.id;
});

/* 7. Profiles. */
console.log("\nprofile");
await check("candidate can edit their profile", async () => {
  const body = await candidate.ok("/api/profile", {
    method: "PATCH",
    body: {
      bio: "Ward nurse updated by the smoke test.",
      yearsExperience: 6,
      skills: ["Patient care", "Triage", "Cannulation"],
      headline: "Emergency ward nurse",
    },
  });
  assert(body.profile, "no profile returned");
  assert(body.profile.yearsExperience === 6, "yearsExperience did not update");
  assert(body.profile.skills.includes("Cannulation"), "skills did not update");
  return body.profile.headline;
});

await check("profile rejects an unknown profession", async () => {
  const res = await candidate.request("/api/profile", {
    method: "PATCH",
    body: { profession: "astronaut" },
  });
  assert(res.status === 400, `expected 400, got ${res.status}`);
  return `status ${res.status}`;
});

await check("profile never exposes a precise address", async () => {
  const body = await candidate.ok("/api/profile");
  const keys = Object.keys(body.profile ?? {});
  assert(!keys.some((k) => /address|street|postal|zip|postcode/i.test(k)),
    `suspicious profile fields: ${keys.join(", ")}`);
  assert(typeof body.profile.currentCity === "string", "no city-level location");
  return `city = ${body.profile.currentCity}`;
});

await check("employer can edit their own profile", async () => {
  const body = await employer.ok("/api/profile/employer", {
    method: "PATCH",
    body: { profile: { jobTitle: "Director of Nursing" } },
  });
  assert(body.employer?.jobTitle === "Director of Nursing",
    `jobTitle did not update: ${JSON.stringify(body).slice(0, 200)}`);
  return body.employer.jobTitle;
});

await check("employer can edit their company profile", async () => {
  const body = await employer.ok("/api/profile/employer", {
    method: "PATCH",
    body: { company: { description: "A hospital group updated by the smoke test." } },
  });
  assert(body.company?.description?.includes("smoke test"),
    `company did not update: ${JSON.stringify(body).slice(0, 200)}`);
  return body.company.name;
});

/* 8. Saved vacancies. */
console.log("\nsaved");
let savedJobId = null;
await check("candidate can save a vacancy", async () => {
  savedJobId = jobs.find((j) => j.id !== vacancyId)?.id ?? jobs[0].id;
  const body = await candidate.ok(`/api/jobs/${savedJobId}/save`, {
    method: "POST",
    body: { saved: true },
  });
  assert(body.saved === true, `expected saved=true, got ${JSON.stringify(body)}`);
});

await check("saved vacancies are listed", async () => {
  const body = await candidate.ok("/api/saved");
  const list = body.jobs ?? body.saved ?? [];
  assert(list.some((j) => (j.id ?? j.jobId) === savedJobId), "saved job missing from the list");
  return `${list.length} saved`;
});

await check("candidate can unsave", async () => {
  const body = await candidate.ok(`/api/jobs/${savedJobId}/save`, {
    method: "POST",
    body: { saved: false },
  });
  assert(body.saved === false, `expected saved=false, got ${JSON.stringify(body)}`);
});

/* 9. Authorisation. */
console.log("\nauthorisation");
await check("anonymous write is rejected", async () => {
  const res = await anon.request(`/api/jobs/${vacancyId}/save`, {
    method: "POST",
    body: { saved: true },
  });
  assert(res.status === 401 || res.status === 403, `expected 401/403, got ${res.status}`);
  return `status ${res.status}`;
});

await check("candidate cannot publish vacancies", async () => {
  const res = await candidate.request("/api/jobs", {
    method: "POST",
    body: {
      title: "Unauthorized Vacancy Attempt",
      profession: "nurse",
      description: "A candidate must never be able to publish a vacancy to the live feed.",
      experienceLevel: "mid",
      minExperienceYears: 2,
      employmentType: "full_time",
      workMode: "onsite",
      cityId: "bengaluru-in",
      status: "published",
    },
  });
  assert(res.status === 403, `expected 403, got ${res.status}`);
  return `status ${res.status}`;
});

await check("employer cannot edit another employer's vacancy", async () => {
  const other = jobs.find((j) => j.isSample) ?? jobs[0];
  const res = await employer.request(`/api/jobs/${other.id}`, {
    method: "PATCH",
    body: { title: "Hijacked Vacancy Title" },
  });
  assert(res.status === 403 || res.status === 404, `expected 403/404, got ${res.status}`);
  return `status ${res.status}`;
});

await check("employer cannot withdraw someone else's application", async () => {
  const res = await employer.request(`/api/applications/${applicationId}`, {
    method: "PATCH",
    body: { status: "rejected" },
  });
  assert(res.status === 403 || res.status === 404 || res.status === 409,
    `expected 403/404/409, got ${res.status}`);
  return `status ${res.status}`;
});

await check("candidate cannot list someone else's applicants", async () => {
  const res = await candidate.request(`/api/applications?job=${vacancyId}`);
  assert(res.status === 401 || res.status === 403, `expected 401/403, got ${res.status}`);
  return `status ${res.status}`;
});

await check("logout ends the session", async () => {
  const scratch = new Client("logout");
  await scratch.ok("/api/auth/login", {
    method: "POST",
    body: { email: `candidate+${stamp}@workhop.dev`, password: PASSWORD },
  });
  await scratch.ok("/api/auth/logout", { method: "POST" });
  const res = await scratch.request("/api/profile");
  assert(res.status === 401 || res.status === 403 || res.status === 307,
    `expected the session to be gone, got ${res.status}`);
  return `status ${res.status}`;
});

/* ------------------------------ summary ------------------------------ */

console.log(`\n${passed} passed, ${failures.length} failed\n`);
if (failures.length) {
  console.log("Failed checks:\n" + failures.map((f) => `  - ${f}`).join("\n") + "\n");
  process.exitCode = 1;
}
