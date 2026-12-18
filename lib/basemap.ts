import L from "leaflet";

/**
 * Map background tiles.
 *
 * CARTO's basemaps (the original look) now need a free API key:
 * https://carto.com/basemaps/apikey. Put it in NEXT_PUBLIC_CARTO_KEY.
 * It is baked into the page at build time, so rebuild/redeploy after setting it.
 *
 * Without a key we fall back to OpenStreetMap's free tiles (light only; dark
 * mode is done by inverting them with CSS, see .basemap-dark in globals.css).
 */
const CARTO_KEY = process.env.NEXT_PUBLIC_CARTO_KEY;

export type MapTheme = "dark" | "light";

function tileUrl(theme: MapTheme) {
  return CARTO_KEY
    ? `https://basemaps.cartocdn.com/rastertiles/${theme}_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_KEY)}`
    : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
}

export function createBasemap(theme: MapTheme): L.TileLayer {
  const layer = L.tileLayer(tileUrl(theme), {
    attribution: CARTO_KEY
      ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: CARTO_KEY ? 20 : 19,
  });
  layer.on("add", () => setDarkFilter(layer, theme));
  return layer;
}

export function setBasemapTheme(layer: L.TileLayer, theme: MapTheme) {
  layer.setUrl(tileUrl(theme));
  setDarkFilter(layer, theme);
}

function setDarkFilter(layer: L.TileLayer, theme: MapTheme) {
  layer.getContainer()?.classList.toggle("basemap-dark", !CARTO_KEY && theme === "dark");
}
