import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * MapLibre GL ships a single minified ESM bundle that contains a runtime-built
 * worker bootstrap:
 *
 *   new Blob([`import ${JSON.stringify(new URL(e, import.meta.url).href)}`])
 *
 * Turbopack mis-lexes that template literal as a dynamic `import()` call and
 * fails the build with `Module not found: Can't resolve <dynamic>`. Webpack
 * handles it, but WorkHop runs on Turbopack (the Next.js 16 default), so we
 * serve MapLibre as a plain static asset and import it at runtime instead of
 * letting the bundler parse it.
 *
 * This script copies the three files we need into `public/vendor/maplibre/`.
 * It runs automatically before `next dev` and `next build` (see package.json),
 * so the vendored copy always matches the installed maplibre-gl version.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "node_modules", "maplibre-gl", "dist");
const TARGET = join(ROOT, "public", "vendor", "maplibre");

const FILES = ["maplibre-gl.mjs", "maplibre-gl-worker.mjs", "maplibre-gl.css"];

mkdirSync(TARGET, { recursive: true });

let copied = 0;
for (const file of FILES) {
  const from = join(SOURCE, file);
  const to = join(TARGET, file);
  copyFileSync(from, to);
  copied += statSync(to).size;
}

console.log(
  `[vendor-maplibre] copied ${FILES.length} files (${(copied / 1024).toFixed(0)} KB) -> public/vendor/maplibre/`,
);
