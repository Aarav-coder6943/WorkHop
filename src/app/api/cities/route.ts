import { handler, ok } from "@/lib/api";
import { cityLabel, searchCities } from "@/lib/cities";

/**
 * GET /api/cities?q= — offline gazetteer search used by location pickers.
 * No external geocoding service is called and no user query leaves the server.
 */
export const GET = handler(async (request) => {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const results = searchCities(q, 8).map((city) => ({
    id: city.id,
    label: cityLabel(city),
    name: city.name,
    region: city.region,
    country: city.country,
    lat: city.lat,
    lng: city.lng,
  }));
  return ok({ results });
});
