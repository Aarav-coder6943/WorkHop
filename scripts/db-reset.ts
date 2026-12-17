/**
 * Drops the local SQLite database so the next `npm run dev` re-seeds from
 * scratch. Safe to run at any time — nothing here is precious.
 */
import { rmSync } from "node:fs";

const path = process.env.WORKHOP_DB_PATH ?? ".data/workhop.sqlite";

try {
  rmSync(path, { force: true });
  console.log(`[db:reset] removed ${path}`);
} catch (error) {
  console.error(`[db:reset] could not remove ${path}:`, error);
  process.exit(1);
}

console.log("[db:reset] the next `npm run dev` will recreate and re-seed it.");
