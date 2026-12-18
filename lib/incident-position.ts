// Where to draw an incident on the map (client-side; imports the map data files).
// 1. The exact pin dropped when it was logged.
// 2. A point on its street, close to its barangay's centre.
// 3. Its barangay's centre, spread out a little so pins don't stack.
import barangaysDataRaw from "../public/map/barangays.json";
import sanjuanStreetsRaw from "../public/map/sanjuan-streets.json";
import { mapNameFromBarangay } from "./incidents";

type LngLat = [number, number];

const barangayCentres: Record<string, [number, number]> = {};
for (const b of (barangaysDataRaw as { barangays: { name: string; coordinates: [number, number] }[] }).barangays) {
  barangayCentres[b.name] = b.coordinates; // [lat, lng]
}

let streetIndex: Record<string, LngLat[]> | null = null;
function streets() {
  if (streetIndex) return streetIndex;
  streetIndex = {};
  for (const feature of (sanjuanStreetsRaw as { features: { properties?: { name?: string }; geometry: { type: string; coordinates: unknown } }[] }).features) {
    const name = feature.properties?.name?.toLowerCase().trim();
    if (!name) continue;
    const coords: LngLat[] =
      feature.geometry.type === "LineString"
        ? (feature.geometry.coordinates as LngLat[])
        : feature.geometry.type === "MultiLineString"
          ? (feature.geometry.coordinates as LngLat[][]).flat()
          : [];
    if (coords.length) streetIndex[name] = (streetIndex[name] ?? []).concat(coords);
  }
  return streetIndex;
}

export type PositionedIncident = {
  id: number;
  barangay: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
};

/** [lat, lng], or null when the incident can't be placed. */
export function incidentLatLng(inc: PositionedIncident): [number, number] | null {
  if (inc.latitude != null && inc.longitude != null) return [inc.latitude, inc.longitude];

  const centre = barangayCentres[mapNameFromBarangay(inc.barangay)];
  const streetName = inc.location.split(",")[0].trim().toLowerCase();
  const index = streets();
  let coords = streetName ? index[streetName] : undefined;
  if (!coords && streetName) {
    const fuzzy = Object.keys(index).find((k) => k.includes(streetName) || streetName.includes(k));
    if (fuzzy) coords = index[fuzzy];
  }

  if (coords?.length) {
    const sorted = centre
      ? [...coords].sort((a, b) => (a[1] - centre[0]) ** 2 + (a[0] - centre[1]) ** 2 - ((b[1] - centre[0]) ** 2 + (b[0] - centre[1]) ** 2))
      : coords;
    const closest = sorted.slice(0, 5);
    const [lng, lat] = closest[inc.id % closest.length];
    return [lat, lng];
  }

  if (!centre) return null;
  // ~30-100 m spread, seeded by the incident id
  const angle = ((inc.id * 137.508) % 360) * (Math.PI / 180);
  const radius = 0.0003 + (inc.id % 7) * 0.0001;
  return [centre[0] + radius * Math.cos(angle), centre[1] + radius * Math.sin(angle)];
}
