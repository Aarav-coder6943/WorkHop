# Maps

WorkHop's primary screen is an interactive MapLibre GL map. This document explains
how the map is wired, why MapLibre is served as a static asset, and how markers,
clustering and geolocation work.

---

## Why MapLibre is vendored (the Turbopack issue)

MapLibre GL ships a single minified ESM bundle that bootstraps its worker at
runtime with code equivalent to:

```js
new Blob([`import ${JSON.stringify(new URL(workerUrl, import.meta.url).href)}`])
```

Turbopack — the default bundler in Next.js 16 — mis-lexes that template literal
as a *dynamic* `import()` call and fails the build with:

```
Module not found: Can't resolve <dynamic>
```

Webpack handles it fine, but WorkHop runs on Turbopack. The fix is to keep
MapLibre entirely out of the bundler's parse path:

1. **`scripts/vendor-maplibre.mjs`** copies three files from
   `node_modules/maplibre-gl/dist/` into `public/vendor/maplibre/`:
   - `maplibre-gl.mjs`  (the library)
   - `maplibre-gl-worker.mjs`  (the worker)
   - `maplibre-gl.css`  (the stylesheet)

   It runs automatically before `next dev` and `next build` (via the `predev`
   and `prebuild` hooks), so the vendored copy always matches the installed
   `maplibre-gl` version.

2. **`src/components/MapView.tsx`** loads them at *runtime* as plain static
   assets. The ESM import is written in a form the bundler cannot statically
   analyse:

   ```ts
   const importRuntime = new Function("url", "return import(url)");
   const maplibregl = await importRuntime("/vendor/maplibre/maplibre-gl.mjs");
   ```

   A `new Function(...)` indirection defeats static analysis, so Turbopack
   never tries to resolve the URL. The CSS is injected with a `<link>` tag
   pointing at `/vendor/maplibre/maplibre-gl.css`.

The worker URL is passed to MapLibre explicitly so it also points at the static
asset rather than trying to derive one from `import.meta.url`:

```ts
new maplibregl.Map({
  container: el,
  style: STYLE,
  workerUrl: "/vendor/maplibre/maplibre-gl-worker.mjs",
  // ...
});
```

This keeps MapLibre's worker architecture intact while sidestepping the bundler
completely. No `.wasm`, no `worker-loader`, no `next.config` transpile hack.

---

## Basemap style

The map uses a keyless style so it needs no billing account and no API key:

- **Basemap:** OpenFreeMap's **positron** vector style — a calm, low-contrast
  light style that fits WorkHop's warm-beige palette without fighting the
  coloured profession markers. It serves vector tiles, sprites and glyphs from
  one public endpoint.
- **Glyphs (labels):** the same OpenFreeMap font server, used to print the
  two-letter profession code on each marker.

```ts
const STYLE: MapStyle = "https://tiles.openfreemap.org/styles/positron";
```

> **Why not CARTO?** WorkHop originally drew `a/b/c.basemaps.cartocdn.com`
> Positron raster tiles. CARTO now answers unauthenticated tile requests with a
> solid **"API KEY REQUIRED" watermark image** — still HTTP 200, so nothing
> errors and the map simply appears blank. OpenFreeMap is a donation-funded,
> open-data project that stays genuinely keyless.

The OpenFreeMap style ships no attribution of its own, so `MapView` supplies one
via `AttributionControl({ customAttribution })`.

For production, self-host the tiles or swap in a commercial provider — `STYLE`
is the only place to change.

### The container must have a height

MapLibre stamps its own `maplibregl-map` class onto the element you pass as
`container`, and its stylesheet ships `.maplibregl-map { position: relative }`.
Because `maplibre-gl.css` is imported *after* `globals.css`, that vendor rule
used to beat a single-class `.map-root { position: absolute; inset: 0 }` on
source order — the container fell back to static flow with **zero height** and
drew the entire map invisibly inside a 0px box.

`.map-root` is therefore sized through the two-class selector
`.map-root.maplibregl-map`, which outranks the vendor rule regardless of
stylesheet order. Keep it that way if you restyle the map surface.

---

## Default view: the CMC Hospital demo hub

Before the user shares a location, the map opens on the city-granularity point for
**Ludhiana, Punjab** (`DEMO_MAP_CENTER` in `src/lib/cities.ts`, derived from the
`ludhiana-in` gazetteer entry so search and the default view never disagree) at zoom
11.5, then frames the vacancies within 80 km — the densest cluster in the sample
dataset. The first paint is therefore a populated local view with **no location
permission and no API key**, and every marker is still a real job row.

An origin (camera target + distance-filter anchor) is only set by an explicit user
action — **Near me** or the manual city picker. Match scores and distances remain
personalised server-side from the candidate's saved city-level profile location.

---

## Markers, clustering and legend

- **One marker per real job.** Every marker maps 1:1 to a published job row with a
  valid city-level coordinate. There are no synthetic or "example" markers.
- **Profession colour + non-colour code.** Each of the 35 professions has a
  distinct colour *and* a 2–3 letter code rendered inside the marker, plus an
  emoji used in the list view and legend. The map is readable without relying on
  colour alone (colour-vision accessibility).
- **Clustering.** When many jobs land on the same city, markers collapse into a
  cluster bubble showing the count. Clicking a cluster zooms to its
  `getClusterExpansionZoom` level and spreads the markers out.
- **Legend.** A profession legend lets the user toggle which professions are
  visible; the active set is reflected in the URL so a filtered map is
  shareable as a link.
- **Selection.** Clicking a marker opens a compact job preview with the AI match
  explanation and *View details* / *Apply* actions. Marker colour is mirrored in
  the preview header so the connection is obvious.

### Data flow

`MapView` fetches `/api/jobs` with the current filter set (profession, level,
type, mode, salary range, distance, text query). When the signed-in user is a
candidate and has a complete profile, the API attaches a `matchScore` to each
job (computed server-side by `src/lib/matching.ts`); when the map has an origin
(Near me / city search) it is passed through for distance filtering, otherwise the
API falls back to the candidate's saved city-level location as the origin.

The component keeps the filter state in the URL (`?profession=nurse&type=full_time&…`)
so refresh and share both work.

---

## Geolocation & search

- **Browser geolocation (optional).** If the user allows it, their coordinates
  become the distance-filter origin. If they deny it — or the API is unavailable
  — the UI falls back to a manual city picker backed by an offline gazetteer
  (`/api/cities`). The map never *requires* location permission.
- **No external geocoding.** City search resolves against the local gazetteer, so
  there is no third-party call and no API key.
- **City-level only.** Candidate coordinates are stored at city granularity.
  Precise addresses are never collected, stored or shown.

---

## Performance notes

- The map is dynamically imported (`next/dynamic`) so it never blocks the initial
  page paint — the splash, login and shell render first.
- MapLibre's own worker handles tile parsing and rendering off the main thread.
- The raster basemap is cheap; there is no vector-tile parsing on the client.
- Marker updates are diffed, not rebuilt, when filters change.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `Module not found: Can't resolve <dynamic>` during build | Turbopack parsing MapLibre's Blob worker bootstrap | Ensure `npm run vendor` has run (it does automatically via `predev`/`prebuild`). Do not import `maplibre-gl` directly in a client component. |
| Map container is blank, no tiles | Network blocked, or style URL unreachable | Check that `tiles.openfreemap.org` is reachable, or point `STYLE` at self-hosted tiles. |
| Map canvas is invisible but the page is fine | `.map-root` collapsed to 0px — a vendor `.maplibregl-map` rule is overriding it | Size the container via `.map-root.maplibregl-map`, not a single-class selector (see "The container must have a height"). |
| Worker errors in console | `workerUrl` not reachable | Confirm `/vendor/maplibre/maplibre-gl-worker.mjs` returns 200. |
| Markers all cluster into one blob at low zoom | Expected behaviour | Click the cluster to zoom in; use the profession legend to narrow the set. |
