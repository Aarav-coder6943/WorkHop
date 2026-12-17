import { LocalStore } from "@/lib/db/local";
import type { WorkHopStore } from "@/lib/db/store";
import { seedDemoData } from "@/lib/seed";

export type { WorkHopStore } from "@/lib/db/store";

const globalRef = globalThis as typeof globalThis & {
  __workhopStore?: WorkHopStore;
};

/**
 * Returns the active data store.
 *
 * `WORKHOP_DATA_MODE=local` (default) runs on SQLite via `node:sqlite` with the
 * built-in auth — this is the development/demo mode and requires no secrets.
 *
 * `WORKHOP_DATA_MODE=supabase` requires the Supabase adapter. The PostgreSQL
 * schema and Row Level Security policies ship in `supabase/migrations/`, and
 * the adapter must implement the `WorkHopStore` interface. No Supabase
 * credentials exist in this environment, so the adapter is intentionally not
 * wired up: the app fails fast with a clear message rather than silently
 * pretending to run against Supabase. See `docs/DATABASE.md`.
 */
export function getStore(): WorkHopStore {
  if (globalRef.__workhopStore) return globalRef.__workhopStore;

  const mode = process.env.WORKHOP_DATA_MODE ?? "local";
  if (mode === "supabase") {
    const missing = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]
      .filter((k) => !process.env[k])
      .join(", ");
    throw new Error(
      "WORKHOP_DATA_MODE=supabase but the Supabase adapter is not wired up in this build" +
        (missing ? ` (missing: ${missing})` : "") +
        ". Apply `supabase/migrations/*.sql`, implement `WorkHopStore` against Supabase " +
        "and select it here. See docs/DATABASE.md. Set WORKHOP_DATA_MODE=local for the " +
        "development/demo store.",
    );
  }

  const store = new LocalStore(process.env.WORKHOP_DB_PATH ?? ".data/workhop.sqlite");
  seedDemoData(store);
  globalRef.__workhopStore = store;
  return store;
}
