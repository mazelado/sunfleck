import type { Location, Site } from "../api/places";

/** A room, as the API gives it. */
export function location(overrides: Partial<Location> = {}): Location {
  return {
    id: 10,
    site_id: 1,
    name: "Living room",
    kind: "indoor",
    temperature_min_c: 18,
    temperature_max_c: 24,
    humidity: "medium",
    exposure: null,
    bed_type: null,
    bed_width_cm: null,
    bed_length_cm: null,
    light_sources: [],
    light_estimate: false,
    light_now: null,
    ...overrides,
  };
}

/** A home with that room. */
export function site(overrides: Partial<Site> = {}): Site {
  return {
    id: 1,
    name: "Home",
    latitude: 52.37,
    longitude: 4.89,
    timezone: "Europe/Amsterdam",
    last_frost: null,
    first_frost: null,
    frost_source: null,
    frost_years: null,
    locations: [location()],
    ...overrides,
  };
}
