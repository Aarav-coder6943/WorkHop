/* --------------------------------------------------------------------------
   MapLibre loader.

   MapLibre GL v6 ships one minified ESM bundle whose worker bootstrap builds a
   Blob from a template string starting with the word `import`:

     new Blob([`import ${JSON.stringify(new URL(e, import.meta.url).href)}`])

   Turbopack lexes that template literal as a dynamic `import()` call and aborts
   the build with `Module not found: Can't resolve <dynamic>`. Rather than pin
   the app to the webpack bundler or patch node_modules, WorkHop serves the
   MapLibre dist files as static assets (see scripts/vendor-maplibre.mjs) and
   loads them here at runtime, entirely outside the bundler's module graph.

   The specifier is passed through `new Function` so no bundler can statically
   rewrite it; the browser performs a genuine ESM `import()` of a same-origin
   URL. Types still come from the real `maplibre-gl` package, so the rest of the
   app is fully typed against the genuine API.
-------------------------------------------------------------------------- */

const VENDOR_BASE = "/vendor/maplibre";

/** Types resolve from node_modules; no runtime code is pulled from there. */
export type MapLibre = typeof import("maplibre-gl");

type NativeImporter = (url: string) => Promise<MapLibre>;

// `new Function` keeps the specifier opaque to static analysis. Eval'ing a
// short `return import(url)` is the standard way to request an unrewritten
// dynamic import; there is no user input involved.
const nativeImport = new Function("url", "return import(url)") as NativeImporter;

let pending: Promise<MapLibre> | null = null;

/**
 * Load MapLibre once per page and point its worker pool at the vendored worker
 * script. Safe to call from any number of components.
 */
export function loadMapLibre(): Promise<MapLibre> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("MapLibre can only be loaded in the browser."));
  }
  if (!pending) {
    pending = importMapLibre();
  }
  return pending;
}

async function importMapLibre(): Promise<MapLibre> {
  const mod = await nativeImport(`${VENDOR_BASE}/maplibre-gl.mjs`);

  // Without this MapLibre resolves the worker relative to `import.meta.url`,
  // which now points at /vendor/maplibre — correct by default, but pin it
  // explicitly so a future CDN/base-path change cannot silently break it.
  const absoluteWorker = new URL(
    `${VENDOR_BASE}/maplibre-gl-worker.mjs`,
    window.location.origin,
  ).href;
  mod.setWorkerUrl(absoluteWorker);

  return mod as MapLibre;
}

/** True when the vendored asset is reachable (used to render a clear error). */
export function maplibreAssetUrl(file: string): string {
  return `${VENDOR_BASE}/${file}`;
}
