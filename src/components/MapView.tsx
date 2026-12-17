"use client";

import { useEffect, useMemo, useRef, useState } from "react";
// Type-only import: the genuine MapLibre types come from node_modules, but no
// runtime code is bundled. The JS loads at runtime from /vendor/maplibre so
// Turbopack never parses MapLibre's bundle — see src/lib/maplibre-loader.ts.
import type { GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { loadMapLibre, type MapLibre } from "@/lib/maplibre-loader";
import { motion, AnimatePresence } from "motion/react";
import Link from "next/link";
import { useToast } from "@/components/Toaster";
import { errorMessage, fetchJson, postJson } from "@/lib/client";
import { searchCities, DEMO_MAP_CENTER, haversineKm, isRemotePlaceholderGeo, type City } from "@/lib/cities";
import {
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LABELS,
  WORK_MODE_LABELS,
  formatSalaryRange,
} from "@/lib/format";
import {
  PROFESSIONS,
  professionCode,
  professionColor,
  professionLabel,
} from "@/lib/professions";
import {
  CloseIcon,
  ListIcon,
  PinIcon,
  SearchIcon,
  SlidersIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { EmptyState, MatchScore, SampleBadge, Spinner } from "@/components/ui";
import type {
  CandidateProfile,
  EmploymentType,
  ExperienceLevel,
  JobListItem,
  Role,
  WorkMode,
} from "@/lib/types";

/* --------------------------------------------------------------------------
   Map view — the primary WorkHop screen.
   Marker data comes from GET /api/jobs (real, published records only); match
   scores and distances are computed server-side so the explanation shown in
   the preview is the same one stored with an application.
-------------------------------------------------------------------------- */

type MapStyle = ConstructorParameters<MapLibre["Map"]>[0]["style"];

/**
 * Keyless basemap — OpenFreeMap's "positron" vector style.
 *
 * WorkHop ships no map API key and must never require one. CARTO's free raster
 * tiles were the original basemap, but they now answer every request with an
 * "API KEY REQUIRED" watermark image (still HTTP 200, so it fails silently and
 * looks like a blank map). OpenFreeMap is a donation-funded, keyless, open
 * data project: the style, vector tiles and glyph PBFs are all served without
 * credentials, and the same endpoint supplies the glyph stack the profession
 * codes are drawn with.
 */
const STYLE: MapStyle = "https://tiles.openfreemap.org/styles/positron";

type MapJob = JobListItem & {
  matchScore: number | null;
  matchSummary: string | null;
  matchSource: "ai" | "rule-based" | null;
  distanceKm: number | null;
  saved: boolean;
  applied: boolean;
};

interface Filters {
  query: string;
  profession: string;
  level: ExperienceLevel | "";
  type: EmploymentType | "";
  mode: WorkMode | "";
  distanceKm: number;
  minSalary: number;
}

const EMPTY_FILTERS: Filters = {
  query: "",
  profession: "",
  level: "",
  type: "",
  mode: "",
  distanceKm: 0,
  minSalary: 0,
};

/**
 * Seed the filters from the URL so a filtered map can be shared as a link.
 * This runs in the lazy `useState` initialiser rather than a mount effect:
 * reading the location is a side effect, and `window` is absent during SSR, so
 * the guard keeps the server and client renders identical.
 */
function filtersFromLocation(): Filters {
  if (typeof window === "undefined") return EMPTY_FILTERS;
  const params = new URLSearchParams(window.location.search);
  return {
    query: params.get("q") ?? "",
    profession: params.get("profession") ?? "",
    level: (params.get("level") as ExperienceLevel) ?? "",
    type: (params.get("type") as EmploymentType) ?? "",
    mode: (params.get("mode") as WorkMode) ?? "",
    distanceKm: Number(params.get("distanceKm") ?? 0) || 0,
    minSalary: Number(params.get("salaryMin") ?? 0) || 0,
  };
}

const EXPERIENCE_CHOICES: ExperienceLevel[] = [
  "entry",
  "junior",
  "mid",
  "senior",
  "lead",
  "executive",
];
const TYPE_CHOICES: EmploymentType[] = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
];
const MODE_CHOICES: WorkMode[] = ["remote", "hybrid", "onsite"];
const DISTANCES = [0, 10, 25, 50, 100];

interface Origin {
  lat: number;
  lng: number;
  label: string;
}

interface Props {
  profile: CandidateProfile | null;
  role: Role;
}

export default function MapView({ profile, role }: Props) {
  const isCandidate = role === "candidate";
  const toast = useToast();
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<InstanceType<MapLibre["Map"]> | null>(null);
  const fittedRef = useRef(false);

  // MapLibre is loaded at runtime from /vendor/maplibre (Turbopack cannot parse
  // its bundle); the map is created only once the module has arrived.
  const [mapLib, setMapLib] = useState<MapLibre | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "error">("loading");

  // `null` marks "not fetched yet"; the loading UI keys off it, and the fetch
  // effect writes synchronously on mount so it is never observable.
  const [result, setResult] = useState<{
    jobs: MapJob[] | null;
    error: string | null;
  }>({ jobs: null, error: null });
  const [filters, setFilters] = useState<Filters>(filtersFromLocation);
  // The map opens on the Ludhiana demo hub for every sign-in; an origin is set
  // only by an explicit user action (Near me / city search). Match scores and
  // distances are still personalised server-side from the saved profile
  // location — this state only drives the camera and the distance filter.
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualQuery, setManualQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const originRef = useRef<Origin | null>(origin);

  // Mirror state into refs for the imperative MapLibre callbacks. Writing refs
  // during render is unsafe under concurrent rendering, so it happens here —
  // and this effect is declared before the map effects, so the map always reads
  // a current value when it is created.
  useEffect(() => {
    selectedIdRef.current = selectedId;
    originRef.current = origin;
  }, [selectedId, origin]);

  const profileComplete = Boolean(profile && profile.onboardingComplete && profile.profession);

  // Keep the URL in sync so a filtered map can be shared as a link.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.query) params.set("q", filters.query);
    if (filters.profession) params.set("profession", filters.profession);
    if (filters.level) params.set("level", filters.level);
    if (filters.type) params.set("type", filters.type);
    if (filters.mode) params.set("mode", filters.mode);
    if (filters.distanceKm) params.set("distanceKm", String(filters.distanceKm));
    if (filters.minSalary) params.set("salaryMin", String(filters.minSalary));
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/map?${qs}` : "/map");
  }, [filters]);

  // Load vacancies whenever filters or the search origin change.
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: "300", sort: "recent" });
    if (filters.query) params.set("q", filters.query);
    if (filters.profession) params.set("profession", filters.profession);
    if (filters.level) params.set("level", filters.level);
    if (filters.type) params.set("type", filters.type);
    if (filters.mode) params.set("mode", filters.mode);
    if (filters.minSalary) params.set("salaryMin", String(filters.minSalary));
    if (origin) {
      params.set("originLat", String(origin.lat));
      params.set("originLng", String(origin.lng));
      if (filters.distanceKm) params.set("distanceKm", String(filters.distanceKm));
    }

    // Keep the current results on screen while refetching; only a real failure
    // replaces them, so the list never blanks on every keystroke.
    fetchJson<{ jobs: MapJob[]; total: number }>(`/api/jobs?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((data) => setResult({ jobs: data.jobs, error: null }))
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setResult({
          jobs: [],
          error: errorMessage(err, "Could not load vacancies."),
        });
      });
    return () => controller.abort();
  }, [filters, origin]);

  const { jobs, error } = result;
  // `null` means "not fetched yet"; the list and the marker source both render
  // empty until the request settles. Memoised so it is a stable dependency:
  // a fresh `?? []` array each render would re-run the map and list effects.
  const visible = useMemo(() => jobs ?? [], [jobs]);
  // Vacancies that have a genuine place to drop a pin. "Anywhere (Remote)"
  // listings carry the 20°N 0°E placeholder, which would otherwise render a
  // marker in the middle of the Atlantic; they stay available in list view.
  const mappable = useMemo(
    () =>
      visible.filter(
        (job) =>
          typeof job.geo?.lat === "number" &&
          typeof job.geo?.lng === "number" &&
          !isRemotePlaceholderGeo(job.geo),
      ),
    [visible],
  );

  const selected = useMemo(
    () => visible.find((job) => job.id === selectedId) ?? null,
    [visible, selectedId],
  );

  const activeFilterCount = [
    filters.profession,
    filters.level,
    filters.type,
    filters.mode,
    filters.distanceKm ? String(filters.distanceKm) : "",
    filters.minSalary ? String(filters.minSalary) : "",
    filters.query,
  ].filter(Boolean).length;

  const suggestions = useMemo(
    () => (manualQuery.trim().length >= 2 ? searchCities(manualQuery, 6) : []),
    [manualQuery],
  );

  const professionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of visible) counts.set(job.profession, (counts.get(job.profession) ?? 0) + 1);
    return counts;
  }, [visible]);

  /* ---------------- MapLibre runtime + map lifecycle ---------------- */
  useEffect(() => {
    let alive = true;
    loadMapLibre()
      .then((mod) => {
        if (!alive) return;
        setMapLib(mod);
        setMapStatus("ready");
      })
      .catch(() => {
        if (!alive) return;
        // `mapStatus` renders the full-size failure panel; list view keeps working.
        setMapStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!mapLib || !mapContainer.current || mapRef.current) return;

    const start = originRef.current;
    const map = new mapLib.Map({
      container: mapContainer.current,
      style: STYLE,
      // No shared location yet → open on the demo hub (CMC Hospital area,
      // Ludhiana) instead of a whole-country zoom-out.
      center: start
        ? [start.lng, start.lat]
        : [DEMO_MAP_CENTER.lng, DEMO_MAP_CENTER.lat],
      zoom: start ? 11 : 11.5,
      attributionControl: false,
      dragRotate: false,
      maxZoom: 16,
    });
    map.addControl(
      new mapLib.AttributionControl({
        compact: true,
        // The OpenFreeMap style carries no attribution of its own.
        customAttribution: "© OpenStreetMap contributors, © OpenFreeMap",
      }),
      "bottom-right",
    );
    map.addControl(new mapLib.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    setMapReady(true);

    map.on("load", () => {
      map.addSource("jobs", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterRadius: 48,
        clusterMaxZoom: 13,
      });

      map.addLayer({
        id: "jobs-clusters",
        type: "circle",
        source: "jobs",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#302d29",
          "circle-stroke-color": "#fffdf7",
          "circle-stroke-width": 2,
          "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 30, 24],
        },
      });
      map.addLayer({
        id: "jobs-cluster-count",
        type: "symbol",
        source: "jobs",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
          "text-font": ["Noto Sans Regular"],
        },
        paint: { "text-color": "#fffdf7" },
      });
      map.addLayer({
        id: "jobs-halo",
        type: "circle",
        source: "jobs",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-opacity": 0.25,
          "circle-radius": 16,
        },
      });
      map.addLayer({
        id: "jobs-unclustered",
        type: "circle",
        source: "jobs",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#fffdf7",
          "circle-stroke-width": 2.5,
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 6, 12, 11, 16, 13],
        },
      });
      map.addLayer({
        id: "jobs-labels",
        type: "symbol",
        source: "jobs",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "code"],
          "text-size": 10,
          "text-offset": [0, 1.6],
          "text-anchor": "top",
          "text-font": ["Noto Sans Regular"],
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#302d29",
          "text-halo-color": "#fffdf7",
          "text-halo-width": 1.5,
        },
      });
      map.addLayer({
        id: "jobs-selected",
        type: "circle",
        source: "jobs",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-color": "#302d29",
          "circle-opacity": 0.3,
          "circle-stroke-color": "#302d29",
          "circle-stroke-width": 2,
          "circle-radius": 19,
        },
      });
    });

    map.on("click", "jobs-clusters", (event) => {
      const feature = event.features?.[0];
      // Bind the geometry to a local: narrowing a property access does not
      // persist across statements, and `GeometryCollection` has no coordinates.
      const geometry = feature?.geometry;
      if (!geometry || geometry.type !== "Point") return;
      const clusterId = (feature.properties as Record<string, unknown>)["cluster_id"];
      if (typeof clusterId !== "number") return;
      const source = map.getSource("jobs") as GeoJSONSource | undefined;
      void source?.getClusterExpansionZoom(clusterId).then((zoom) => {
        // `geometry` is a GeoJSON object ({ type, coordinates }), not a tuple —
        // reading the coordinates is what actually centres the zoom.
        const [lng, lat] = geometry.coordinates;
        map.easeTo({ center: [lng, lat], zoom, duration: 500 });
      });
    });

    map.on("click", "jobs-unclustered", (event) => {
      const feature = event.features?.[0];
      const id = (feature?.properties as Record<string, unknown> | undefined)?.["id"];
      if (typeof id === "string") setSelectedId(id);
    });

    const setCursor = (cursor: string) => {
      map.getCanvas().style.cursor = cursor;
    };
    map.on("mouseenter", "jobs-unclustered", () => setCursor("pointer"));
    map.on("mouseleave", "jobs-unclustered", () => setCursor(""));
    map.on("mouseenter", "jobs-clusters", () => setCursor("pointer"));
    map.on("mouseleave", "jobs-clusters", () => setCursor(""));

    map.on("click", (event) => {
      const layers = ["jobs-unclustered", "jobs-clusters"].filter((id) => map.getLayer(id));
      if (!layers.length) return;
      const hits = map.queryRenderedFeatures(event.point, { layers });
      if (hits.length === 0) setSelectedId(null);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [mapLib]);

  // Push vacancy data into the map source whenever it changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const apply = () => {
      const source = map.getSource("jobs") as GeoJSONSource | undefined;
      if (!source) return;
      source.setData({
        type: "FeatureCollection",
        features: mappable.map((job) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [job.geo.lng, job.geo.lat] },
          properties: {
            id: job.id,
            color: professionColor(job.profession),
            code: professionCode(job.profession),
          },
        })),
      });
      if (map.getLayer("jobs-selected")) {
        map.setFilter("jobs-selected", ["==", ["get", "id"], selectedIdRef.current ?? ""]);
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);

    // First load without an origin: frame the vacancies around the demo hub
    // (CMC Hospital, Ludhiana) so the map opens on a populated local view.
    // Vacancies further away are still reachable by zooming out.
    //
    // The radius is deliberately tight (~45 km). A wider frame pulls in
    // Jalandhar and Hoshiarpur 55–78 km to the north, which drags the camera
    // back until the Ludhiana cluster is jammed against the bottom edge. At
    // 45 km the frame is the hub itself: all its pins, spread across the city.
    if (!fittedRef.current && !originRef.current && mappable.length > 0) {
      const local = mappable.filter(
        (job) => haversineKm(DEMO_MAP_CENTER, job.geo) <= 45,
      );
      const frame = local.length > 0 ? local : mappable;
      let minLng = Infinity;
      let minLat = Infinity;
      let maxLng = -Infinity;
      let maxLat = -Infinity;
      for (const job of frame) {
        minLng = Math.min(minLng, job.geo.lng);
        maxLng = Math.max(maxLng, job.geo.lng);
        minLat = Math.min(minLat, job.geo.lat);
        maxLat = Math.max(maxLat, job.geo.lat);
      }
      fittedRef.current = true;
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        {
          // The search box and filter row float over the top of the map, so the
          // frame is padded further down than up — otherwise the northernmost
          // pins hide underneath the controls.
          padding: { top: 150, bottom: 70, left: 70, right: 70 },
          maxZoom: 12,
          duration: 0,
        },
      );
    }
  }, [mappable, mapReady]);

  // Fly to the selected vacancy (marker click or list row).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected?.geo) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.easeTo({
      center: [selected.geo.lng, selected.geo.lat],
      zoom: Math.max(map.getZoom(), 13),
      duration: reduced ? 0 : 650,
      padding: { bottom: Math.min(360, window.innerHeight * 0.35) },
    });
  }, [selected, mapReady]);

  // Follow the origin (geolocation or manual city) on the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !origin) return;
    map.easeTo({
      center: [origin.lng, origin.lat],
      zoom: Math.max(map.getZoom(), 10),
      duration: 500,
    });
  }, [origin, mapReady]);

  /* ---------------- Actions ---------------- */
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setLocationNote("This browser can’t share a location — search for a city instead.");
      setManualOpen(true);
      return;
    }
    setLocating(true);
    setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setOrigin({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: "My location",
        });
        setManualOpen(false);
        setManualQuery("");
        toast.push("Using your location for distances and filters.", "success");
      },
      () => {
        setLocating(false);
        setLocationNote("Location access was denied — search for a city instead.");
        setManualOpen(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 },
    );
  };

  const chooseCity = (city: City) => {
    setOrigin({ lat: city.lat, lng: city.lng, label: `${city.name}, ${city.country}` });
    setManualQuery("");
    setManualOpen(false);
    setLocationNote(null);
  };

  const clearOrigin = () => {
    setOrigin(null);
    setLocationNote(null);
  };

  /** Optimistically flip the flag, remembering the prior value to roll back. */
  const patchSaved = (jobId: string, saved: boolean) =>
    setResult((current) =>
      current.jobs
        ? {
            ...current,
            jobs: current.jobs.map((item) =>
              item.id === jobId ? { ...item, saved } : item,
            ),
          }
        : current,
    );

  const toggleSave = async (job: MapJob) => {
    const wasSaved = job.saved;
    patchSaved(job.id, !wasSaved);
    try {
      const outcome = await postJson<{ saved: boolean }>(`/api/jobs/${job.id}/save`);
      patchSaved(job.id, outcome.saved);
      toast.push(
        outcome.saved ? "Saved — find it under Saved vacancies." : "Removed from saved vacancies.",
        "success",
      );
    } catch (err) {
      patchSaved(job.id, wasSaved);
      toast.push(errorMessage(err, "Could not update saved vacancies."), "error");
    }
  };

  const salaryOf = (job: MapJob) =>
    formatSalaryRange(job.salaryMin, job.salaryMax, job.currency, job.salaryPeriod);

  /* ---------------- Render ---------------- */
  return (
    <div className="relative h-full w-full">
      <div ref={mapContainer} className="map-root" aria-label="Interactive vacancy map" />

      {/* MapLibre is fetched at runtime; show a calm placeholder until it is ready. */}
      {mapStatus === "loading" ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-canvas"
          role="status"
          aria-live="polite"
        >
          <div className="panel flex items-center gap-2 px-4 py-2.5 text-sm text-ink-soft">
            <Spinner />
            Loading the interactive map…
          </div>
        </div>
      ) : null}

      {mapStatus === "error" ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-canvas p-6"
          role="alert"
        >
          <div className="panel max-w-sm p-5 text-center">
            <h2 className="text-sm font-semibold">The map could not load</h2>
            <p className="mt-1.5 text-xs text-ink-soft">
              Vacancies are still available — switch to list view, or reload the page to try the
              map again.
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="panel absolute left-1/2 top-4 z-30 -translate-x-1/2 px-4 py-2 text-sm font-medium text-danger"
        >
          {error}
        </div>
      ) : null}

      {/* Search, location and view controls */}
      <div className="absolute left-3 top-3 z-20 flex w-[min(25rem,calc(100vw-1.5rem))] flex-col gap-2 sm:left-4 sm:top-4">
        <div className="panel flex items-center gap-2 px-3 py-2">
          <SearchIcon size={16} className="shrink-0 text-ink-soft" />
          <input
            className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-ink-faint"
            placeholder="Search job title, employer or city"
            value={filters.query}
            onChange={(event) => setFilter("query", event.target.value)}
            aria-label="Search vacancies"
          />
          {filters.query ? (
            <button
              onClick={() => setFilter("query", "")}
              className="text-ink-soft hover:text-ink"
              aria-label="Clear search"
            >
              <CloseIcon size={15} />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            className={`btn btn-sm ${filtersOpen ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
          >
            <SlidersIcon size={15} />
            Filters{activeFilterCount ? ` · ${activeFilterCount}` : ""}
          </button>
          <button
            className={`btn btn-sm ${legendOpen ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setLegendOpen((open) => !open)}
            aria-expanded={legendOpen}
          >
            <span aria-hidden>●</span> Legend
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => setView(view === "map" ? "list" : "map")}
            aria-label={view === "map" ? "Switch to list view" : "Switch to map view"}
          >
            {view === "map" ? <ListIcon size={15} /> : <PinIcon size={15} />}
            {view === "map" ? "List" : "Map"}
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={useMyLocation}
            disabled={locating}
            aria-label="Use my location for distance filtering"
            title="Use my location (falls back to city search)"
          >
            {locating ? <Spinner /> : <TargetIcon size={15} />}
            <span className="hidden sm:inline">Near me</span>
          </button>
        </div>

        {/* Manual location fallback */}
        {manualOpen || locationNote ? (
          <div className="panel p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="label mb-0" htmlFor="map-city">
                {locationNote ?? "Search a city to measure distance from"}
              </label>
              <button
                onClick={() => {
                  setManualOpen(false);
                  setLocationNote(null);
                }}
                aria-label="Close location search"
                className="text-ink-soft hover:text-ink"
              >
                <CloseIcon size={15} />
              </button>
            </div>
            <input
              id="map-city"
              className="input mt-2"
              placeholder="e.g. Bengaluru, London, remote"
              value={manualQuery}
              onChange={(event) => setManualQuery(event.target.value)}
              autoComplete="off"
            />
            {suggestions.length > 0 ? (
              <ul className="thin-scroll mt-2 max-h-44 overflow-y-auto">
                {suggestions.map((city) => (
                  <li key={city.id}>
                    <button
                      onClick={() => chooseCity(city)}
                      className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
                    >
                      <span className="font-medium">{city.name}</span>
                      <span className="text-ink-soft">
                        {" "}
                        · {city.region}, {city.country}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : manualQuery.trim().length >= 2 ? (
              <p className="mt-2 text-xs text-ink-soft">No city matches that search.</p>
            ) : null}
            {origin ? (
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2 text-xs">
                <span className="truncate text-ink-soft">Distances from {origin.label}</span>
                <button onClick={clearOrigin} className="font-semibold text-primary hover:underline">
                  Clear
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Profile completion prompt */}
        {isCandidate && !profileComplete ? (
          <div className="panel flex items-start gap-2.5 p-3">
            <SparklesIcon size={17} className="mt-0.5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {profile ? "Finish your profile" : "Create your candidate profile"}
              </p>
              <p className="text-xs text-ink-soft">
                Match scores and explanations appear once your skills and experience are on file.
              </p>
            </div>
            <Link href="/profile" className="btn btn-sm btn-soft shrink-0">
              {profile ? "Finish" : "Start"}
            </Link>
          </div>
        ) : null}

        {/* Filters */}
        <AnimatePresence>
          {filtersOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="panel thin-scroll max-h-[55vh] overflow-y-auto p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Filters</h2>
                {activeFilterCount > 0 ? (
                  <button
                    className="text-xs font-semibold text-primary hover:underline"
                    onClick={() => setFilters({ ...EMPTY_FILTERS, query: filters.query })}
                  >
                    Clear all
                  </button>
                ) : null}
              </div>

              <label className="label" htmlFor="filter-profession">
                Profession
              </label>
              <select
                id="filter-profession"
                className="input mb-3"
                value={filters.profession}
                onChange={(event) => setFilter("profession", event.target.value)}
              >
                <option value="">All professions</option>
                {PROFESSIONS.map((profession) => (
                  <option key={profession.id} value={profession.id}>
                    {profession.icon} {profession.label}
                  </option>
                ))}
              </select>

              <span className="label">Experience level</span>
              <div className="mb-3 flex flex-wrap gap-1.5">
                <button
                  className="chip"
                  data-active={filters.level === ""}
                  onClick={() => setFilter("level", "")}
                >
                  Any
                </button>
                {EXPERIENCE_CHOICES.map((level) => (
                  <button
                    key={level}
                    className="chip"
                    data-active={filters.level === level}
                    onClick={() => setFilter("level", filters.level === level ? "" : level)}
                  >
                    {EXPERIENCE_LABELS[level]}
                  </button>
                ))}
              </div>

              <span className="label">Employment type</span>
              <div className="mb-3 flex flex-wrap gap-1.5">
                <button
                  className="chip"
                  data-active={filters.type === ""}
                  onClick={() => setFilter("type", "")}
                >
                  Any
                </button>
                {TYPE_CHOICES.map((type) => (
                  <button
                    key={type}
                    className="chip"
                    data-active={filters.type === type}
                    onClick={() => setFilter("type", filters.type === type ? "" : type)}
                  >
                    {EMPLOYMENT_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>

              <span className="label">Work mode</span>
              <div className="mb-3 flex flex-wrap gap-1.5">
                <button
                  className="chip"
                  data-active={filters.mode === ""}
                  onClick={() => setFilter("mode", "")}
                >
                  Any
                </button>
                {MODE_CHOICES.map((mode) => (
                  <button
                    key={mode}
                    className="chip"
                    data-active={filters.mode === mode}
                    onClick={() => setFilter("mode", filters.mode === mode ? "" : mode)}
                  >
                    {WORK_MODE_LABELS[mode]}
                  </button>
                ))}
              </div>

              <span className="label">
                Distance{origin ? ` from ${origin.label}` : ""}
              </span>
              <div className="mb-1 flex flex-wrap gap-1.5">
                {DISTANCES.map((distance) => (
                  <button
                    key={distance}
                    className="chip"
                    data-active={filters.distanceKm === distance}
                    disabled={!origin && distance > 0}
                    title={!origin ? "Set a location first" : undefined}
                    onClick={() => setFilter("distanceKm", distance)}
                  >
                    {distance === 0 ? "Any distance" : `${distance} km`}
                  </button>
                ))}
              </div>
              {!origin ? (
                <p className="mb-3 text-xs text-ink-soft">
                  Use “Near me” or search a city to filter by distance.
                </p>
              ) : null}

              <label className="label" htmlFor="filter-salary">
                Minimum salary
                {filters.minSalary ? ` · ₹${filters.minSalary.toLocaleString("en-IN")}` : ""}
              </label>
              <input
                id="filter-salary"
                type="range"
                min={0}
                max={2_000_000}
                step={50_000}
                value={filters.minSalary}
                onChange={(event) => setFilter("minSalary", Number(event.target.value))}
                className="w-full accent-[#596747]"
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Profession legend */}
      <AnimatePresence>
        {legendOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="panel absolute bottom-4 right-4 z-20 max-h-[52vh] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Profession legend</h2>
              <button onClick={() => setLegendOpen(false)} aria-label="Close legend">
                <CloseIcon size={15} className="text-ink-soft" />
              </button>
            </div>
            <p className="mb-3 text-xs text-ink-soft">
              Markers carry a colour <em>and</em> a code, so roles stay distinguishable without
              relying on colour alone.
            </p>
            <ul className="space-y-1.5">
              {[...PROFESSIONS]
                .sort(
                  (a, b) =>
                    (professionCounts.get(b.id) ?? 0) - (professionCounts.get(a.id) ?? 0) ||
                    a.label.localeCompare(b.label),
                )
                .map((profession) => (
                  <li key={profession.id} className="flex items-center gap-2 text-xs">
                    <span
                      className="grid size-6 shrink-0 place-items-center rounded-full text-[9px] font-bold"
                      style={{
                        backgroundColor: profession.color,
                        color: profession.onColor,
                      }}
                      aria-hidden
                    >
                      {profession.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-ink">{profession.label}</span>
                    <span className="tabular-nums text-ink-soft">
                      {professionCounts.get(profession.id) ?? 0}
                    </span>
                  </li>
                ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* No-results overlay (map view) */}
      {view === "map" && jobs !== null && visible.length === 0 ? (
        <div className="absolute inset-x-4 top-1/2 z-10 mx-auto max-w-sm -translate-y-1/2">
          <div className="panel p-4">
            <EmptyState
              title="No vacancies match these filters"
              body="Widen the distance, clear a filter, or check back shortly."
              action={
                <button className="btn btn-ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </button>
              }
            />
          </div>
        </div>
      ) : null}

      {/* List view */}
      {view === "list" ? (
        <div className="thin-scroll absolute inset-0 z-10 overflow-y-auto bg-canvas/95 p-3 backdrop-blur sm:p-4">
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm text-ink-soft">
                {jobs === null ? "Loading vacancies…" : `${visible.length} vacancies`}
                {origin && filters.distanceKm ? ` within ${filters.distanceKm} km` : ""}
              </p>
              <button className="btn btn-sm btn-ghost" onClick={() => setView("map")}>
                <PinIcon size={15} /> Back to map
              </button>
            </div>

            {jobs === null ? (
              <div className="panel flex items-center justify-center gap-3 p-10 text-ink-soft">
                <Spinner /> <span className="text-sm">Loading vacancies…</span>
              </div>
            ) : visible.length === 0 ? (
              <div className="panel">
                <EmptyState
                  title="No vacancies match these filters"
                  body="Try a wider distance range or fewer filters."
                />
              </div>
            ) : (
              <ul className="space-y-2.5">
                {visible.map((job) => (
                  <li key={job.id} className="panel p-4 transition hover:shadow-[var(--shadow-float)]">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/jobs/${job.id}`}
                            className="font-semibold hover:text-primary"
                          >
                            {job.title}
                          </Link>
                          {job.isSample ? <SampleBadge /> : null}
                          {job.applied ? (
                            <span className="chip" data-active="true">
                              Applied
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-sm text-ink-soft">
                          {job.companyName} · {job.city}
                          {job.distanceKm != null ? ` · ${Math.round(job.distanceKm)} km` : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: professionColor(job.profession) }}
                          >
                            {professionCode(job.profession)} · {professionLabel(job.profession)}
                          </span>
                          <span className="chip">{EXPERIENCE_LABELS[job.experienceLevel]}</span>
                          <span className="chip">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
                          <span className="chip">{WORK_MODE_LABELS[job.workMode]}</span>
                          {salaryOf(job) ? <span className="chip">{salaryOf(job)}</span> : null}
                        </div>
                        {job.matchSummary ? (
                          <p className="mt-2 text-xs text-ink-soft">{job.matchSummary}</p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <MatchScore score={job.matchScore} size="sm" />
                        <div className="flex flex-col gap-1.5">
                          <Link href={`/jobs/${job.id}`} className="btn btn-sm btn-primary">
                            View job
                          </Link>
                          <button
                            className="btn btn-sm btn-ghost"
                            onClick={() => {
                              setSelectedId(job.id);
                              setView("map");
                            }}
                          >
                            Show on map
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {/* Selected vacancy preview */}
      <AnimatePresence>
        {selected ? (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-label={`Vacancy preview: ${selected.title}`}
            className="panel thin-scroll absolute inset-x-3 bottom-3 z-20 max-h-[62vh] overflow-y-auto p-4 sm:inset-x-4 sm:bottom-4 lg:left-4 lg:right-auto lg:w-[27rem]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-semibold">{selected.title}</h2>
                  {selected.isSample ? <SampleBadge /> : null}
                </div>
                <p className="truncate text-sm text-ink-soft">
                  {selected.companyName} · {selected.city}
                  {selected.distanceKm != null
                    ? ` · ${Math.round(selected.distanceKm)} km away`
                    : ""}
                </p>
              </div>
              <button
                onClick={() => setSelectedId(null)}
                aria-label="Close vacancy preview"
                className="shrink-0 text-ink-soft hover:text-ink"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                style={{ backgroundColor: professionColor(selected.profession) }}
              >
                {professionCode(selected.profession)} · {professionLabel(selected.profession)}
              </span>
              <span className="chip">{EXPERIENCE_LABELS[selected.experienceLevel]}</span>
              <span className="chip">{EMPLOYMENT_TYPE_LABELS[selected.employmentType]}</span>
              <span className="chip">{WORK_MODE_LABELS[selected.workMode]}</span>
              {salaryOf(selected) ? <span className="chip">{salaryOf(selected)}</span> : null}
            </div>

            {/* Transparent match explanation */}
            <div className="mt-3 rounded-xl bg-surface-muted p-3">
              <div className="flex items-center gap-3">
                <MatchScore score={selected.matchScore} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {selected.matchScore == null
                      ? "Match not calculated"
                      : `Profile match · ${selected.matchSource === "ai" ? "AI-written explanation" : "rule-based"}`}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {selected.matchSummary ?? "Complete your profile to see why this job matches."}
                  </p>
                </div>
              </div>
              {selected.matchSource === "ai" ? (
                <p className="mt-1.5 text-[11px] text-ink-faint">
                  The score is deterministic; the wording was produced by the configured LLM.
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/jobs/${selected.id}`} className="btn btn-sm btn-primary flex-1">
                View details
              </Link>
              {isCandidate ? (
                <>
                  <Link
                    href={`/jobs/${selected.id}#apply`}
                    className="btn btn-sm btn-soft flex-1"
                  >
                    {selected.applied ? "Applied" : "Apply"}
                  </Link>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => void toggleSave(selected)}
                    aria-pressed={selected.saved}
                  >
                    {selected.saved ? "Saved" : "Save"}
                  </button>
                </>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Result count */}
      <div className="panel absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 px-3 py-1.5 text-xs text-ink-soft lg:block">
        {jobs === null
          ? "Loading vacancies…"
          : mappable.length === visible.length
            ? `${visible.length} vacancies shown`
            : `${visible.length} vacancies shown · ${visible.length - mappable.length} remote-only (list view)`}
        {origin && filters.distanceKm ? ` within ${filters.distanceKm} km of ${origin.label}` : ""}
      </div>

      {jobs === null ? (
        <div className="panel absolute bottom-4 left-4 z-10 flex items-center gap-2 px-3 py-2 text-sm text-ink-soft">
          <Spinner /> Loading vacancies…
        </div>
      ) : null}
    </div>
  );
}
