/**
 * Offline city gazetteer used for location search and distance filters.
 *
 * Why offline: it works without third-party geocoding keys, keeps the demo
 * deterministic and avoids sending user queries to external services.
 * A provider boundary is documented in `docs/MAPS.md` for production geocoding.
 *
 * Coordinates are city-centre points. Candidate locations are stored at city
 * granularity only — precise home addresses are never collected or exposed.
 */

export interface City {
  id: string;
  name: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  aliases: string[];
}

export const CITIES: City[] = [
  // India
  { id: "bengaluru-in", name: "Bengaluru", region: "Karnataka", country: "India", lat: 12.9716, lng: 77.5946, aliases: ["Bangalore"] },
  { id: "mumbai-in", name: "Mumbai", region: "Maharashtra", country: "India", lat: 19.076, lng: 72.8777, aliases: ["Bombay"] },
  { id: "delhi-in", name: "New Delhi", region: "Delhi", country: "India", lat: 28.6139, lng: 77.209, aliases: ["Delhi", "NCR"] },
  { id: "hyderabad-in", name: "Hyderabad", region: "Telangana", country: "India", lat: 17.385, lng: 78.4867, aliases: [] },
  { id: "chennai-in", name: "Chennai", region: "Tamil Nadu", country: "India", lat: 13.0827, lng: 80.2707, aliases: ["Madras"] },
  { id: "pune-in", name: "Pune", region: "Maharashtra", country: "India", lat: 18.5204, lng: 73.8567, aliases: [] },
  { id: "kolkata-in", name: "Kolkata", region: "West Bengal", country: "India", lat: 22.5726, lng: 88.3639, aliases: ["Calcutta"] },
  { id: "ahmedabad-in", name: "Ahmedabad", region: "Gujarat", country: "India", lat: 23.0225, lng: 72.5714, aliases: [] },
  { id: "jaipur-in", name: "Jaipur", region: "Rajasthan", country: "India", lat: 26.9124, lng: 75.7873, aliases: [] },
  { id: "lucknow-in", name: "Lucknow", region: "Uttar Pradesh", country: "India", lat: 26.8467, lng: 80.9462, aliases: [] },
  { id: "chandigarh-in", name: "Chandigarh", region: "Chandigarh", country: "India", lat: 30.7333, lng: 76.7794, aliases: [] },
  { id: "kochi-in", name: "Kochi", region: "Kerala", country: "India", lat: 9.9312, lng: 76.2673, aliases: ["Cochin"] },
  { id: "indore-in", name: "Indore", region: "Madhya Pradesh", country: "India", lat: 22.7196, lng: 75.8577, aliases: [] },
  { id: "surat-in", name: "Surat", region: "Gujarat", country: "India", lat: 21.1702, lng: 72.8311, aliases: [] },
  { id: "nagpur-in", name: "Nagpur", region: "Maharashtra", country: "India", lat: 21.1458, lng: 79.0882, aliases: [] },
  { id: "bhubaneswar-in", name: "Bhubaneswar", region: "Odisha", country: "India", lat: 20.2961, lng: 85.8245, aliases: [] },
  { id: "guwahati-in", name: "Guwahati", region: "Assam", country: "India", lat: 26.1445, lng: 91.7362, aliases: [] },
  { id: "coimbatore-in", name: "Coimbatore", region: "Tamil Nadu", country: "India", lat: 11.0168, lng: 76.9558, aliases: [] },
  { id: "visakhapatnam-in", name: "Visakhapatnam", region: "Andhra Pradesh", country: "India", lat: 17.6868, lng: 83.2185, aliases: ["Vizag"] },
  { id: "ludhiana-in", name: "Ludhiana", region: "Punjab", country: "India", lat: 30.901, lng: 75.8573, aliases: ["CMC", "CMC Ludhiana", "Manchester of Punjab"] },
  { id: "mohali-in", name: "Mohali", region: "Punjab", country: "India", lat: 30.7046, lng: 76.7179, aliases: ["Tricity"] },
  { id: "jalandhar-in", name: "Jalandhar", region: "Punjab", country: "India", lat: 31.326, lng: 75.5762, aliases: ["Jullundur"] },
  { id: "amritsar-in", name: "Amritsar", region: "Punjab", country: "India", lat: 31.634, lng: 74.8723, aliases: [] },
  { id: "patiala-in", name: "Patiala", region: "Punjab", country: "India", lat: 30.3398, lng: 76.3869, aliases: [] },
  { id: "hoshiarpur-in", name: "Hoshiarpur", region: "Punjab", country: "India", lat: 31.5346, lng: 75.9136, aliases: [] },

  // Wider world (remote-friendly hubs)
  { id: "london-gb", name: "London", region: "England", country: "United Kingdom", lat: 51.5072, lng: -0.1276, aliases: [] },
  { id: "manchester-gb", name: "Manchester", region: "England", country: "United Kingdom", lat: 53.4808, lng: -2.2426, aliases: [] },
  { id: "dublin-ie", name: "Dublin", region: "Leinster", country: "Ireland", lat: 53.3498, lng: -6.2603, aliases: [] },
  { id: "berlin-de", name: "Berlin", region: "Berlin", country: "Germany", lat: 52.52, lng: 13.405, aliases: [] },
  { id: "amsterdam-nl", name: "Amsterdam", region: "North Holland", country: "Netherlands", lat: 52.3676, lng: 4.9041, aliases: [] },
  { id: "paris-fr", name: "Paris", region: "Île-de-France", country: "France", lat: 48.8566, lng: 2.3522, aliases: [] },
  { id: "dubai-ae", name: "Dubai", region: "Dubai", country: "United Arab Emirates", lat: 25.2048, lng: 55.2708, aliases: [] },
  { id: "singapore-sg", name: "Singapore", region: "Singapore", country: "Singapore", lat: 1.3521, lng: 103.8198, aliases: [] },
  { id: "new-york-us", name: "New York", region: "New York", country: "United States", lat: 40.7128, lng: -74.006, aliases: ["NYC"] },
  { id: "san-francisco-us", name: "San Francisco", region: "California", country: "United States", lat: 37.7749, lng: -122.4194, aliases: ["SF"] },
  { id: "toronto-ca", name: "Toronto", region: "Ontario", country: "Canada", lat: 43.6532, lng: -79.3832, aliases: [] },
  { id: "sydney-au", name: "Sydney", region: "New South Wales", country: "Australia", lat: -33.8688, lng: 151.2093, aliases: [] },
  { id: "melbourne-au", name: "Melbourne", region: "Victoria", country: "Australia", lat: -37.8136, lng: 144.9631, aliases: [] },
  { id: "nairobi-ke", name: "Nairobi", region: "Nairobi County", country: "Kenya", lat: -1.2921, lng: 36.8219, aliases: [] },
  { id: "cape-town-za", name: "Cape Town", region: "Western Cape", country: "South Africa", lat: -33.9249, lng: 18.4241, aliases: [] },
  { id: "singapore-remote", name: "Anywhere (Remote)", region: "Remote", country: "Remote", lat: 20, lng: 0, aliases: ["Remote", "Work from anywhere"] },
];

const BY_NAME = new Map(
  CITIES.flatMap((c) => [c.name.toLowerCase(), c.id] as const).map(
    ([name, id]) => [name, id] as const,
  ),
);

export function findCityById(id: string): City | null {
  return CITIES.find((c) => c.id === id) ?? null;
}

/** Case-insensitive search over city names, aliases, region and country. */
export function searchCities(query: string, limit = 8): City[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: Array<{ city: City; score: number }> = [];
  for (const city of CITIES) {
    const name = city.name.toLowerCase();
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (city.aliases.some((a) => a.toLowerCase().startsWith(q))) score = 1;
    else if (name.includes(q)) score = 2;
    else if (city.aliases.some((a) => a.toLowerCase().includes(q))) score = 3;
    else if (
      city.region.toLowerCase().includes(q) ||
      city.country.toLowerCase().includes(q)
    )
      score = 4;
    if (score >= 0) scored.push({ city, score });
  }
  scored.sort((a, b) => a.score - b.score || a.city.name.localeCompare(b.city.name));
  return scored.slice(0, limit).map((s) => s.city);
}

export function cityLabel(city: City): string {
  return city.country === city.name
    ? city.name
    : `${city.name}, ${city.country}`;
}

export function findCityByName(name: string): City | null {
  const id = BY_NAME.get(name.toLowerCase());
  return id ? findCityById(id) : null;
}

/**
 * Sentinel used for "work from anywhere" listings. It is a deliberate
 * placeholder, not a real place — 20°N 0°E sits in the Gulf of Guinea — so it
 * must never be plotted on the map or measured as a distance.
 */
export const REMOTE_PLACEHOLDER_GEO: { lat: number; lng: number } = {
  lat: 20,
  lng: 0,
};

/** True when a coordinate is the "Anywhere (Remote)" sentinel rather than a place. */
export function isRemotePlaceholderGeo(
  geo: { lat: number; lng: number } | null | undefined,
): boolean {
  if (!geo) return false;
  return geo.lat === REMOTE_PLACEHOLDER_GEO.lat && geo.lng === REMOTE_PLACEHOLDER_GEO.lng;
}

/** Great-circle distance in kilometres. */
export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Where the map opens before the user shares a location: the CMC Hospital
 * area of Ludhiana, Punjab (city-granularity point, not a precise address).
 * Derived from the gazetteer so search and the default view never disagree.
 */
export const DEMO_MAP_CENTER: { lat: number; lng: number } =
  findCityById("ludhiana-in") ?? { lat: 30.901, lng: 75.8573 };
