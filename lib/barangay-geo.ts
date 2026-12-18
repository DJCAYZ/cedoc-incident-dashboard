// Barangay outlines for the incident form: "which barangay is this GPS point in?"
// and the small preview map. Client-side; imports public/map/sanjuan.json.
import sanjuanGeoRaw from "../public/map/sanjuan.json";
import { barangayFromMapName } from "./incidents";

type Ring = [number, number][]; // [lng, lat]
export type BarangayShape = { name: string; mapName: string; rings: Ring[]; label: [number, number] };

type RawFeature = { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
const features = (sanjuanGeoRaw as unknown as { features: RawFeature[] }).features;

const labelPoints: Record<string, [number, number]> = {};
for (const f of features) {
  if (f.geometry.type !== "Point") continue;
  const rel = (f.properties["@relations"] as { reltags?: { name?: string } }[] | undefined)?.[0];
  const name = (f.properties.name as string | undefined) ?? rel?.reltags?.name;
  if (name) labelPoints[name] = f.geometry.coordinates as [number, number];
}

export const BARANGAY_SHAPES: BarangayShape[] = features
  .filter((f) => f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon")
  .map((f) => {
    const mapName = String(f.properties.name);
    const rings: Ring[] =
      f.geometry.type === "Polygon"
        ? (f.geometry.coordinates as Ring[])
        : (f.geometry.coordinates as Ring[][]).flat();
    const outer = rings[0];
    const centroid: [number, number] = [
      outer.reduce((s, p) => s + p[0], 0) / outer.length,
      outer.reduce((s, p) => s + p[1], 0) / outer.length,
    ];
    return { name: barangayFromMapName(mapName), mapName, rings, label: labelPoints[mapName] ?? centroid };
  });

function inRing(lng: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The barangay (record name) containing this point, or null if it's outside San Juan. */
export function barangayAt(lat: number, lng: number): string | null {
  for (const shape of BARANGAY_SHAPES) {
    // Even-odd over all rings handles holes.
    let inside = false;
    for (const ring of shape.rings) if (inRing(lng, lat, ring)) inside = !inside;
    if (inside) return shape.name;
  }
  return null;
}
