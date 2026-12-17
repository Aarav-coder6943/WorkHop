"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { errorMessage, postJson } from "@/lib/client";
import { LocationPicker, type CityOption } from "@/components/LocationPicker";
import { useToast } from "@/components/Toaster";
import { Field, Spinner } from "@/components/ui";
import { BriefcaseIcon, UserIcon } from "@/components/icons";
import { EXPERIENCE_LABELS, EXPERIENCE_ORDER } from "@/lib/format";
import { PROFESSIONS, PROFESSION_CATEGORIES } from "@/lib/professions";
import type { ExperienceLevel, Role } from "@/lib/types";

type Step = 0 | 1;

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const { push } = useToast();

  const [step, setStep] = useState<Step>(0);
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");

  // Candidate details
  const [profession, setProfession] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("entry");
  const [yearsExperience, setYearsExperience] = useState(0);
  const [currentCity, setCurrentCity] = useState<CityOption | null>(null);

  // Employer details
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [employerCity, setEmployerCity] = useState<CityOption | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const professionGroups = useMemo(
    () =>
      PROFESSION_CATEGORIES.map((category) => ({
        category,
        items: PROFESSIONS.filter((profession) => profession.category === category),
      })).filter((group) => group.items.length > 0),
    [],
  );

  const detailsValid = useMemo(() => {
    if (fullName.trim().length < 2) return false;
    if (email.trim().length < 3 || password.length < 8) return false;
    if (role === "candidate") return Boolean(profession && currentCity);
    if (role === "employer") return Boolean(companyName.trim().length >= 2 && employerCity);
    return false;
  }, [
    fullName,
    email,
    password,
    role,
    profession,
    currentCity,
    companyName,
    employerCity,
  ]);

  const submit = async () => {
    if (!role) return;
    setBusy(true);
    setError(null);
    try {
      const body =
        role === "candidate"
          ? {
              role,
              email: email.trim(),
              password,
              fullName: fullName.trim(),
              profession,
              experienceLevel,
              yearsExperience,
              currentCityId: currentCity!.id,
            }
          : {
              role,
              email: email.trim(),
              password,
              fullName: fullName.trim(),
              companyName: companyName.trim(),
              jobTitle: jobTitle.trim() || undefined,
              industry: industry.trim() || undefined,
              website: website.trim() || undefined,
              cityId: employerCity!.id,
            };
      await postJson<{ user: { role: string } }>("/api/auth/register", body);
      push(role === "candidate" ? "Welcome to WorkHop" : "Company account created", "success");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not create the account."));
      setBusy(false);
    }
  };

  if (step === 0) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-ink-soft">I’m joining as a…</p>

        <div className="grid gap-3">
          <RoleCard
            selected={role === "candidate"}
            onSelect={() => setRole("candidate")}
            icon={<UserIcon size={20} />}
            title="Candidate"
            body="Search the map, track applications and take optional AI preliminary interviews."
          />
          <RoleCard
            selected={role === "employer"}
            onSelect={() => setRole("employer")}
            icon={<BriefcaseIcon size={20} />}
            title="Employer"
            body="Post vacancies, review applicants and manage your hiring pipeline."
          />
        </div>

        <button
          className="btn btn-primary w-full"
          disabled={!role}
          onClick={() => setStep(1)}
        >
          Continue
        </button>

        <p className="text-center text-sm text-ink-soft">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => {
            setStep(0);
            setError(null);
          }}
          disabled={busy}
        >
          ← Back
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-faint">
          Step 2 of 2 · {role === "candidate" ? "Your profile" : "Your company"}
        </span>
      </div>

      <Field label="Full name" htmlFor="reg-name">
        <input
          id="reg-name"
          className="input"
          autoComplete="name"
          placeholder={role === "employer" ? "Your name" : "Your full name"}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          required
        />
      </Field>

      <Field
        label="Email"
        htmlFor="reg-email"
        hint="Used to sign in and receive application updates."
      >
        <input
          id="reg-email"
          type="email"
          className="input"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="reg-password"
        error={password && password.length < 8 ? "At least 8 characters, with a letter and a number." : null}
      >
        <div className="relative">
          <input
            id="reg-password"
            type={showPassword ? "text" : "password"}
            className="input pr-16"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:underline"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </Field>

      {role === "candidate" ? (
        <>
          <Field label="Profession" htmlFor="reg-profession">
            <select
              id="reg-profession"
              className="input"
              value={profession}
              onChange={(event) => setProfession(event.target.value)}
              required
            >
              <option value="">Choose your profession</option>
              {professionGroups.map((group) => (
                <optgroup key={group.category} label={group.category}>
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.icon} {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Experience level" htmlFor="reg-level">
              <select
                id="reg-level"
                className="input"
                value={experienceLevel}
                onChange={(event) => setExperienceLevel(event.target.value as ExperienceLevel)}
              >
                {EXPERIENCE_ORDER.map((level) => (
                  <option key={level} value={level}>
                    {EXPERIENCE_LABELS[level]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Years of experience" htmlFor="reg-years" hint="0 is fine for starters.">
              <input
                id="reg-years"
                type="number"
                min={0}
                max={50}
                className="input"
                value={yearsExperience}
                onChange={(event) => setYearsExperience(Number(event.target.value))}
              />
            </Field>
          </div>

          <LocationPicker
            label="Where are you based?"
            value={currentCity}
            onChange={setCurrentCity}
            placeholder="Search your city"
            hint="City only — precise addresses are never stored."
            required
          />
        </>
      ) : (
        <>
          <Field label="Company name" htmlFor="reg-company">
            <input
              id="reg-company"
              className="input"
              autoComplete="organization"
              placeholder="Acme Healthcare"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your job title" htmlFor="reg-title">
              <input
                id="reg-title"
                className="input"
                placeholder="Hiring manager"
                value={jobTitle}
                onChange={(event) => setJobTitle(event.target.value)}
              />
            </Field>
            <Field label="Industry" htmlFor="reg-industry">
              <input
                id="reg-industry"
                className="input"
                placeholder="Healthcare"
                value={industry}
                onChange={(event) => setIndustry(event.target.value)}
              />
            </Field>
          </div>

          <Field label="Website" htmlFor="reg-website">
            <input
              id="reg-website"
              type="url"
              className="input"
              placeholder="https://example.com"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </Field>

          <LocationPicker
            label="Company location"
            value={employerCity}
            onChange={setEmployerCity}
            placeholder="Search city or country"
            required
          />
        </>
      )}

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary w-full" disabled={busy || !detailsValid}>
        {busy ? (
          <>
            <Spinner /> Creating account…
          </>
        ) : (
          "Create account"
        )}
      </button>

      <p className="text-center text-xs text-ink-faint">
        Your account starts with no vacancies applied to — everything you do next is stored
        privately.
      </p>
    </form>
  );
}

function RoleCard({
  selected,
  onSelect,
  icon,
  title,
  body,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={[
        "flex gap-3 rounded-2xl border p-4 text-left transition",
        selected
          ? "border-primary bg-primary-soft shadow-[0_0_0_3px_rgba(89,103,71,0.14)]"
          : "border-line bg-surface hover:border-line-strong",
      ].join(" ")}
    >
      <span
        className={[
          "grid size-10 shrink-0 place-items-center rounded-xl",
          selected ? "bg-primary text-[#fbfaf5]" : "bg-canvas-deep text-ink-soft",
        ].join(" ")}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-soft">{body}</span>
      </span>
    </button>
  );
}
