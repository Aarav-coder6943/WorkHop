import { findCityById, searchCities, type City } from "@/lib/cities";

export interface ResolvedLocation {
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  cityId: string;
}

/**
 * Resolves a user-supplied location reference (city id from the gazetteer or a
 * free-text city name) into a structured location. Returns null when nothing
 * matches, so arbitrary coordinates can never be written to the database.
 */
export function resolveLocation(
  cityId?: string,
  cityName?: string,
): ResolvedLocation | null {
  let city: City | null = null;
  if (cityId) city = findCityById(cityId);
  if (!city && cityName) city = searchCities(cityName, 1)[0] ?? null;
  if (!city) return null;
  return {
    cityId: city.id,
    city: city.name,
    region: city.region,
    country: city.country,
    lat: city.lat,
    lng: city.lng,
  };
}
