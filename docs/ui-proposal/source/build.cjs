// Builds the CEDOC UI proposal mockups (HTML) from the app's real map data + sample incidents.
// Usage: node build.cjs <project-dir> <out-dir>
const fs = require("fs");
const path = require("path");
const [PROJ, OUT] = process.argv.slice(2);

// ---------- icons (lucide, same set the app uses) ----------
const iconCache = {};
function iconNode(name) {
  if (iconCache[name]) return iconCache[name];
  const src = fs.readFileSync(path.join(PROJ, "node_modules/lucide-react/dist/esm/icons", name + ".mjs"), "utf8");
  const alias = src.match(/export \{ default \} from '\.\/([\w-]+)\.mjs'/);
  if (alias) return (iconCache[name] = iconNode(alias[1]));
  const m = src.match(/const __iconNode = (\[[\s\S]*?\]);\s*\n/);
  return (iconCache[name] = new Function("return " + m[1])());
}
function icon(name, size = 16, color = "currentColor", sw = 2) {
  const inner = iconNode(name).map(([tag, attrs]) => {
    const a = Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ");
    return `<${tag} ${a}/>`;
  }).join("");
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

// ---------- palette ----------
const SEV = {
  Critical: { c: "#dc3c3d", ic: "circle-alert" },
  High: { c: "#f18a59", ic: "triangle-alert" },
  Moderate: { c: "#fbb315", ic: "triangle-alert" },
  Normal: { c: "#0aac23", ic: "circle-check" },
};
const SEQ = ["#16233d", "#1757ac", "#2370cd", "#338ced", "#6aabf1"]; // 0,1,2,3,4+ (validated, dark/ordinal)
const binColor = n => SEQ[Math.min(n, 4)];

// ---------- map ----------
const geo = JSON.parse(fs.readFileSync(path.join(PROJ, "public/map/sanjuan.json"), "utf8"));
const streets = JSON.parse(fs.readFileSync(path.join(PROJ, "public/map/sanjuan-streets.json"), "utf8"));
const river = JSON.parse(fs.readFileSync(path.join(PROJ, "public/map/san-juan-river.json"), "utf8"));
const polys = geo.features.filter(f => f.geometry.type === "Polygon");
const labelPts = Object.fromEntries(geo.features.filter(f => f.geometry.type === "Point").map(f => [f.properties.name || (f.properties["@relations"] || [])[0]?.reltags?.name, f.geometry.coordinates]));
for (const p of polys) if (!labelPts[p.properties.name]) { const r = p.geometry.coordinates[0]; labelPts[p.properties.name] = [r.reduce((a, q) => a + q[0], 0) / r.length, r.reduce((a, q) => a + q[1], 0) / r.length]; }

const COUNTS = { "Greenhills": 5, "Corazon de Jesus": 4, "Kabayanan": 3, "Pedro Cruz": 3, "Little Baguio": 2, "Salapan": 2, "Progreso": 2, "Batis": 1, "Onse": 1, "West Crame": 1, "Isabelita": 1 };

const INCIDENTS = [
  { sev: "Critical", name: "Collapsed spectator, unresponsive", type: "Medical case", brgy: "Greenhills", street: "Ortigas Ave. cor. Wilson St.", unit: "EMS", status: "Response ongoing", open: "4 min", isNew: true, by: "encoder.ana", at: "10:38 AM", pin: [0, 0] },
  { sev: "High", name: "Motorcycle vs jeepney", type: "Road traffic accident", brgy: "Pedro Cruz", street: "N. Domingo St.", unit: "PNP · EMS", status: "Response ongoing", open: "12 min", isNew: true, by: "encoder.ben", at: "10:30 AM", pin: [0, 6] },
  { sev: "High", name: "Child separated from family", type: "Lost child", brgy: "Corazon de Jesus", street: "Pinaglabanan St.", unit: "CDRRMD", status: "Validated", open: "18 min", isNew: true, by: "encoder.ana", at: "10:24 AM", pin: [-6, 2] },
  { sev: "Moderate", name: "Parade marshal, dizziness", type: "Heat exhaustion", brgy: "Little Baguio", street: "Santolan Rd.", unit: "EMS", status: "Monitoring", open: "26 min", isNew: true, by: "encoder.carlo", at: "10:16 AM", pin: [4, 4] },
  { sev: "Moderate", name: "Crowd pushing at barricade", type: "Public disturbance", brgy: "Kabayanan", street: "P. Guevarra St.", unit: "PNP", status: "Validated", open: "41 min", by: "encoder.ben", at: "10:01 AM", pin: [0, 0] },
  { sev: "Normal", name: "Elderly spectator, minor fall", type: "Slips and falls", brgy: "Salapan", street: "F. Blumentritt St.", unit: "EMS", status: "Monitoring", open: "52 min", by: "encoder.carlo", at: "9:50 AM", pin: [0, 2] },
  { sev: "Normal", name: "Sagging wire over route", type: "Electrical hazard", brgy: "Progreso", street: "J. Ruiz St.", unit: "CDRRMD", status: "Reported", open: "1 h 08 m", overdue: true, by: "encoder.ana", at: "9:34 AM", pin: [2, -2] },
];

function makeProjector(w, h, pad, focus, padT = pad, padB = pad) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const src = focus ? polys.filter(p => focus.includes(p.properties.name)) : polys;
  for (const p of src) for (const ring of p.geometry.coordinates) for (const [x, y] of ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const kx = Math.cos(((minY + maxY) / 2) * Math.PI / 180);
  const s = Math.min((w - 2 * pad) / ((maxX - minX) * kx), (h - padT - padB) / (maxY - minY));
  const ox = (w - (maxX - minX) * kx * s) / 2, oy = padT + (h - padT - padB - (maxY - minY) * s) / 2;
  return ([x, y]) => [ox + (x - minX) * kx * s, oy + (maxY - y) * s];
}
const pathFromRings = (rings, P) => rings.map(r => r.map((pt, i) => { const [x, y] = P(pt); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("") + "Z").join("");
const pathFromLine = (line, P) => line.map((pt, i) => { const [x, y] = P(pt); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("");

function mapSVG({ w, h, pad = 24, padT, padB, labelOnly = null, labels = true, labelSize = 12, pins = INCIDENTS, pinR = 10, callout = true, focus = null, highlight = null, surface = "#0b1220", surfaceOpacity = 1, counts = COUNTS, showCounts = true }) {
  const P = makeProjector(w, h, pad, focus, padT ?? pad, padB ?? pad);
  let out = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block"><rect width="${w}" height="${h}" fill="${surface}" fill-opacity="${surfaceOpacity}"/>`;
  // barangays
  for (const p of polys) {
    const n = p.properties.name;
    const fill = showCounts ? binColor(counts[n] || 0) : (highlight === n ? "#1757ac" : "#16233d");
    out += `<path d="${pathFromRings(p.geometry.coordinates, P)}" fill="${fill}" stroke="${highlight === n ? "#9dc8f7" : "#0b1220"}" stroke-width="${highlight === n ? 2.5 : 1.5}" fill-rule="evenodd"/>`;
  }
  // streets (major only)
  for (const f of streets.features) {
    const hw = f.properties.highway;
    if (!["trunk", "primary", "secondary", "motorway"].includes(hw)) continue;
    const lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const l of lines) out += `<path d="${pathFromLine(l, P)}" fill="none" stroke="#94a3b8" stroke-opacity="0.28" stroke-width="${hw === "secondary" ? 1.2 : 2}"/>`;
  }
  // river
  const rl = river.type === "MultiLineString" ? river.coordinates : river.type === "LineString" ? [river.coordinates] : [];
  for (const l of rl) out += `<path d="${pathFromLine(l, P)}" fill="none" stroke="#7dd3fc" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>`;
  // labels
  if (labels) for (const p of polys) {
    const n = p.properties.name, pt = labelPts[n]; if (!pt || (labelOnly && !labelOnly.includes(n))) continue;
    const [x, y] = P(pt);
    out += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="${labelSize}" font-weight="600" fill="#e2e8f0" fill-opacity="0.86" stroke="#0b1220" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" font-family="Inter, Segoe UI, sans-serif">${n}</text>`;
  }
  // pins
  for (const inc of pins) {
    const pt = labelPts[inc.brgy]; if (!pt) continue;
    let [x, y] = P(pt); const sc = pinR / 10; x += inc.pin[0] * 3 * sc; y += 24 * sc + inc.pin[1] * 3 * sc;
    const c = SEV[inc.sev].c;
    if (inc.isNew) out += `<circle cx="${x}" cy="${y}" r="${pinR * 2.6}" fill="none" stroke="${c}" stroke-opacity="0.22" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${pinR * 1.8}" fill="none" stroke="${c}" stroke-opacity="0.5" stroke-width="2"/>`;
    out += `<circle cx="${x}" cy="${y}" r="${pinR}" fill="${c}" stroke="${surface}" stroke-width="2.5"/>`;
    if (callout && inc.sev === "Critical") {
      const tx = x + pinR * 2.9, ty = y - pinR * 0.2, label = `${inc.type} · ${inc.open}`;
      const tw = label.length * 7.6 + 20;
      out += `<line x1="${x + pinR}" y1="${y}" x2="${tx}" y2="${ty}" stroke="${c}" stroke-width="1.5"/>`;
      out += `<rect x="${tx}" y="${ty - 14}" width="${tw}" height="28" rx="6" fill="#0f172a" stroke="${c}" stroke-width="1.5"/>`;
      out += `<text x="${tx + 10}" y="${ty + 5}" font-size="13.5" font-weight="700" fill="#f1f5f9" font-family="Inter, Segoe UI, sans-serif">${label}</text>`;
    }
  }
  return out + `</svg>`;
}

// ---------- shared CSS ----------
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
:root{--page:#020617;--panel:#0f172a;--panel2:#131d33;--line:rgba(148,163,184,.16);--line2:rgba(148,163,184,.28);--ink:#f1f5f9;--ink2:#94a3b8;--ink3:#64748b;--accent:#338ced;--accentBg:rgba(51,140,237,.14);--good:#0aac23;--warn:#fbb315;--serious:#f18a59;--crit:#dc3c3d}
html,body{background:var(--page);color:var(--ink);font-family:Inter,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.ic{flex:none;display:inline-block;vertical-align:middle}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:16px}
.tnum{font-variant-numeric:tabular-nums}
.row{display:flex;align-items:center}
.muted{color:var(--ink2)} .faint{color:var(--ink3)}
.sev{display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--ink);white-space:nowrap}
.tag{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:2px 7px;border-radius:6px}
.tag-new{background:var(--accentBg);color:#9dc8f7;border:1px solid rgba(51,140,237,.45)}
.mock{position:fixed;font-size:11px;font-weight:800;letter-spacing:.12em;color:#fbb315;border:1px dashed rgba(251,179,21,.6);padding:3px 8px;border-radius:6px;background:rgba(251,179,21,.06);text-transform:uppercase;z-index:9}
.chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line2);border-radius:999px;padding:7px 13px;font-size:13.5px;font-weight:600;color:#cbd5e1;background:transparent;white-space:nowrap}
.chip.on{background:var(--accentBg);border-color:var(--accent);color:#e0efff}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:10px;font-weight:700;font-size:14px;padding:10px 16px;border:1px solid var(--line2);color:var(--ink);background:#162039;white-space:nowrap}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.ghost{background:transparent}
.field{border:1px solid var(--line2);border-radius:10px;background:#0b1326;padding:10px 12px;font-size:14.5px;color:var(--ink);display:flex;align-items:center;gap:8px}
.lbl{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2);margin-bottom:7px;display:flex;align-items:center;gap:6px}
.req{color:#f18a59;font-weight:800}
`;
const sevPill = (s, size = 16, fs = 15) => `<span class="sev" style="font-size:${fs}px">${icon(SEV[s].ic, size, SEV[s].c, 2.4)}${s}</span>`;
const page = (title, w, h, body, extraCss = "") => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>${CSS}html,body{width:${w}px;height:${h}px;overflow:hidden}${extraCss}</style></head><body>${body}</body></html>`;

// =====================================================================
// 1) WALL DASHBOARD (1920x1080)
// =====================================================================
const DIRECTIVES = [
  { title: "Pre-position EMS teams", desc: "EMS teams stationed at Pinaglabanan Shrine and Greenhills from 7:00 AM until the parade ends.", at: "Dec 16, 7:30 AM" },
  { title: "Hydration points on the parade route", desc: "Water stations every 300 m along the route. CHO restocks every 2 hours.", at: "Dec 16, 7:45 AM" },
  { title: "Lost-child desk at City Hall lobby", desc: "Lost-child and lost-and-found desk staffed by CDRRMD. Encoders log every report as a Lost child incident.", at: "Dec 16, 8:00 AM" },
  { title: "Road closures and rerouting", desc: "N. Domingo St. and Pinaglabanan St. closed to traffic 2:00–8:00 PM. TPMO handles rerouting and towing.", at: "Dec 17, 6:00 AM" },
  { title: "Hourly radio check", desc: "All deployed units report their status to CEDOC on the hour, every hour, until stand-down.", at: "Dec 18, 6:00 AM" },
];
function dashboard(opts = {}) {
  const W = 1920, H = 1080;
  const css = `
  body{background:#020617 url("file:///${PROJ.replace(/\\/g, "/")}/app/SANJUAN.jpg") center bottom / cover no-repeat}
  body:before{content:"";position:fixed;inset:0;background:linear-gradient(180deg,rgba(2,6,23,.10),rgba(2,6,23,.38))}
  .wrap .panel{background:rgba(15,23,42,.80);border-color:rgba(148,163,184,.22);backdrop-filter:blur(14px);box-shadow:0 10px 30px rgba(2,6,23,.35)}
  .wrap{position:absolute;inset:0;padding:20px 24px;display:grid;grid-template-rows:68px 118px 1fr 50px;gap:16px}
  .hdr{display:flex;align-items:center;justify-content:space-between;padding:0 20px}
  .brand{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:900;letter-spacing:.18em}
  .dot{width:13px;height:13px;border-radius:50%;background:var(--crit);box-shadow:0 0 0 6px rgba(220,60,61,.18)}
  .event{display:flex;align-items:center;gap:10px;margin-left:22px;padding:9px 16px;border:1px solid var(--line2);border-radius:12px;font-size:19px;font-weight:700;letter-spacing:0}
  .clock{font-size:34px;font-weight:800;letter-spacing:.02em}
  .live{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;color:#cbd5e1;padding:8px 14px;border-radius:999px;background:rgba(10,172,35,.10);border:1px solid rgba(10,172,35,.4)}
  .kpis{display:grid;grid-template-columns:1fr 1fr 1fr 1fr 1fr 1.3fr;gap:16px}
  .kpi{padding:16px 22px;display:flex;flex-direction:column;justify-content:center;gap:2px}
  .kpi .k{font-size:14px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--ink2)}
  .kpi .v{font-size:56px;font-weight:900;line-height:1.05}
  .kpi .s{font-size:14.5px;color:var(--ink2);font-weight:600}
  .main{display:grid;grid-template-columns:1.32fr 1fr;gap:16px;min-height:0}
  .mapP{position:relative;overflow:hidden}
  .wrap .panel.mapP{background:rgba(15,23,42,.30);backdrop-filter:blur(2px)}
  .mapTitle{text-shadow:0 1px 6px rgba(2,6,23,.9)}
  .mapTitle{position:absolute;top:16px;left:18px;font-size:15px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#cbd5e1;display:flex;gap:8px;align-items:center}
  .legend{position:absolute;left:16px;bottom:16px;background:rgba(15,23,42,.94);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;gap:26px}
  .legend h4{font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink2);margin-bottom:8px}
  .sw{display:flex;gap:3px} .sw div{width:34px;text-align:center;font-size:12px;font-weight:700;color:#cbd5e1} .sw span{display:block;height:12px;border-radius:3px;margin-bottom:4px}
  .lg{display:flex;gap:14px;font-size:13px}
  .right{display:grid;grid-template-rows:1fr auto;gap:16px;min-height:0}
  .ph{display:flex;align-items:center;justify-content:space-between;padding:14px 20px 10px}
  .ph h3{font-size:16px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#cbd5e1;display:flex;align-items:center;gap:10px}
  .count{background:#1e293b;border-radius:8px;padding:2px 9px;font-size:15px;color:var(--ink)}
  .inc{display:grid;grid-template-columns:128px 1fr 104px 84px;align-items:center;gap:14px;padding:10px 20px;border-top:1px solid var(--line);height:69px}
  .inc.new{background:linear-gradient(90deg,rgba(51,140,237,.13),rgba(51,140,237,0) 60%)}
  .inc .t{font-size:18px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:8px}
  .inc .m{font-size:13.5px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
  .unit{font-size:13px;font-weight:800;color:#cbd5e1;border:1px solid var(--line2);border-radius:7px;padding:3px 8px;text-align:center;white-space:nowrap}
  .age{font-size:17px;font-weight:800;text-align:right;white-space:nowrap}
  .res{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:4px 20px 18px}
  .rr{margin-top:9px} .rr .row{justify-content:space-between;font-size:15px;font-weight:600} .rr b{font-size:16px}
  .bar{height:6px;background:#1e293b;border-radius:4px;margin-top:5px;overflow:hidden} .bar i{display:block;height:100%;background:var(--accent);border-radius:4px}
  .foot{display:flex;align-items:center;justify-content:space-between;padding:0 20px;font-size:16px}
  .foot .d{display:flex;align-items:center;gap:12px;color:#e2e8f0;font-weight:600;white-space:nowrap;overflow:hidden}
  .foot .sep{color:var(--ink3)}
  .vall{display:inline-flex;align-items:center;gap:4px;margin-left:10px;font-size:14px;font-weight:800;color:#fbb315;border:1px solid rgba(251,179,21,.55);background:rgba(251,179,21,.08);border-radius:8px;padding:5px 10px}
  .vall.on{background:rgba(251,179,21,.22)}
  .dov{position:fixed;inset:0;background:rgba(2,6,23,.62);backdrop-filter:blur(3px);z-index:20;display:grid;place-items:center}
  .dlg{width:1120px;background:rgba(15,23,42,.97);border:1px solid var(--line2);border-radius:20px;padding:26px 30px 22px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
  .dlg .dh{display:flex;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid var(--line)}
  .dlg h2{font-size:28px;font-weight:900;display:flex;align-items:center;gap:12px}
  .di{display:grid;grid-template-columns:46px 1fr auto;gap:18px;padding:18px 4px;border-bottom:1px solid var(--line);align-items:start}
  .di .n{width:40px;height:40px;border-radius:12px;background:rgba(251,179,21,.12);border:1px solid rgba(251,179,21,.45);color:#fbb315;display:grid;place-items:center;font-weight:900;font-size:18px}
  .di h3{font-size:21px;font-weight:800} .di p{font-size:17px;color:#cbd5e1;margin-top:5px;line-height:1.45}
  .di .w{font-size:14px;color:var(--ink2);font-weight:600;white-space:nowrap;margin-top:4px}
  .hot{display:flex;gap:22px;font-weight:800;white-space:nowrap} .hot span{color:var(--ink2);font-weight:600;margin-right:6px}
  `;
  const mapW = Math.round((W - 48 - 16) * 1.32 / 2.32), mapH = H - 40 - 68 - 118 - 50 - 48;
  const incRows = INCIDENTS.map(i => `
    <div class="inc ${i.isNew ? "new" : ""}">
      <div>${sevPill(i.sev, 18, 16)}</div>
      <div style="min-width:0"><div class="t">${i.isNew ? '<span class="tag tag-new">New</span>' : ""}${i.name}</div>
      <div class="m">${i.type} &nbsp;·&nbsp; ${icon("map-pin", 13, "#94a3b8")} ${i.brgy} &nbsp;·&nbsp; ${i.status}</div></div>
      <div class="unit">${i.unit}</div>
      <div class="age tnum" style="${i.overdue ? "color:var(--warn)" : ""}">${i.overdue ? icon("clock", 15, "#fbb315", 2.4) + " " : ""}${i.open}</div>
    </div>`).join("");
  const resRow = (n, a, t) => `<div class="rr"><div class="row"><span>${n}</span><span class="tnum"><b>${a}</b><span class="muted"> / ${t}</span></span></div><div class="bar"><i style="width:${(a / t * 100).toFixed(0)}%"></i></div></div>`;
  const body = `
  <div class="mock" style="top:0;left:50%;transform:translateX(-50%);border-top:0;border-radius:0 0 6px 6px;background:rgba(2,6,23,.85)">Proposal mockup · sample data</div>
  <div class="wrap">
    <div class="hdr panel">
      <div class="row"><div class="brand"><span class="dot"></span>CEDOC</div>
        <div class="event">${icon("radio", 18, "#94a3b8")} Metro Manila Film Festival 2026 ${icon("chevron-down", 18, "#94a3b8")}</div>
        <span class="muted" style="margin-left:14px;font-size:15px;font-weight:600">Event started Dec 16, 8:00 AM</span></div>
      <div class="row" style="gap:22px"><div class="live"><span style="width:9px;height:9px;border-radius:50%;background:var(--good)"></span>Live · updated 4 s ago</div>
        <div style="text-align:right"><div class="clock tnum">10:42:15 AM</div><div class="muted" style="font-size:14px;font-weight:600;margin-top:-2px">Friday, December 18, 2026</div></div></div>
    </div>
    <div class="kpis">
      <div class="panel kpi"><div class="k">Active incidents</div><div class="v tnum">7</div><div class="s">1 critical · 2 high</div></div>
      <div class="panel kpi"><div class="k">New · last hour</div><div class="v tnum">4</div><div class="s">latest at 10:38 AM</div></div>
      <div class="panel kpi"><div class="k">Resolved</div><div class="v tnum">18</div><div class="s">of 25 logged this event</div></div>
      <div class="panel kpi"><div class="k">Injured</div><div class="v tnum">6</div><div class="s">in 5 incidents</div></div>
      <div class="panel kpi"><div class="k">Missing</div><div class="v tnum">0</div><div class="s">no open reports</div></div>
      <div class="panel kpi"><div class="k">Longest open</div><div class="v tnum" style="font-size:44px">1 h 08 m</div><div class="s" style="display:flex;align-items:center;gap:6px">${icon("clock", 15, "#fbb315", 2.4)} Electrical hazard · Progreso</div></div>
    </div>
    <div class="main">
      <div class="panel mapP">${mapSVG({ w: mapW, h: mapH, pad: 30, padT: 58, padB: 118, labelSize: 13.5, pinR: 11, surfaceOpacity: 0.42 })}
        <div class="mapTitle">${icon("map", 17, "#94a3b8")} San Juan City · live map</div>
        <div class="legend">
          <div><h4>Incidents this event, per barangay</h4><div class="sw">${SEQ.map((c, i) => `<div><span style="background:${c};${i === 0 ? "border:1px solid #334155" : ""}"></span>${i === 4 ? "4+" : i}</div>`).join("")}</div></div>
          <div><h4>Active incidents</h4><div class="lg">${Object.keys(SEV).map(s => sevPill(s, 15, 13)).join("")}</div>
            <div class="muted" style="font-size:12px;margin-top:8px;display:flex;align-items:center;gap:6px"><svg width="22" height="16"><circle cx="11" cy="8" r="7" fill="none" stroke="#94a3b8" stroke-width="1.5"/><circle cx="11" cy="8" r="3.5" fill="#94a3b8"/></svg>Ring = new in the last hour</div></div>
        </div>
      </div>
      <div class="right">
        <div class="panel" style="overflow:hidden">
          <div class="ph"><h3>${icon("siren", 18, "#94a3b8")} Live incidents <span class="count tnum">7</span></h3><span class="muted" style="font-size:14px;font-weight:600">Most severe first · time open</span></div>
          ${incRows}
        </div>
        <div class="panel">
          <div class="ph" style="padding-bottom:0"><h3>${icon("users", 18, "#94a3b8")} Resources out</h3><span class="muted" style="font-size:14px;font-weight:600">deployed / total</span></div>
          <div class="res">
            <div>${resRow("CDRRMD responders", 32, 40)}${resRow("EMS medics", 22, 28)}${resRow("PNP", 30, 35)}</div>
            <div>${resRow("Ambulances", 5, 6)}${resRow("Rescue vans", 3, 4)}${resRow("Fire trucks (BFP)", 2, 3)}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="panel foot">
      <div class="d">${icon("shield-check", 18, "#fbb315")}<b style="color:#fbb315;letter-spacing:.08em;font-size:13px">DIRECTIVES</b><span class="count tnum" style="font-size:13px">${DIRECTIVES.length}</span> ${DIRECTIVES[0].title} <span class="sep">•</span> ${DIRECTIVES[1].title} <span class="sep">•</span> ${DIRECTIVES[2].title} <span class="sep">•</span> <span class="faint">+${DIRECTIVES.length - 3} more</span>
        <span class="vall ${opts.directives ? "on" : ""}">View all directives ${icon("chevron-right", 16, "currentColor", 2.6)}</span></div>
      <div class="hot">${icon("phone", 17, "#94a3b8")}<div><span>CDRRMD / EMS</span>137-135</div><div><span>Hotline</span>160-165</div></div>
    </div>
  </div>`;
  const modal = !opts.directives ? "" : `
  <div class="dov"><div class="dlg">
    <div class="dh"><h2>${icon("shield-check", 28, "#fbb315", 2.2)} Preparedness directives <span class="count tnum" style="font-size:18px">${DIRECTIVES.length}</span></h2>
      <div class="row" style="gap:16px"><span class="muted" style="font-size:15px;font-weight:600">Metro Manila Film Festival 2026 · closes by itself after 30 s</span><span class="btn" style="font-size:16px">${icon("x", 18)} Close</span></div></div>
    ${DIRECTIVES.map((d, k) => `<div class="di"><div class="n">${k + 1}</div><div><h3>${d.title}</h3><p>${d.desc}</p></div><div class="w">Issued ${d.at}</div></div>`).join("")}
    <div class="faint" style="font-size:14px;margin-top:14px">Directives are added and edited by CEDOC admins under Event setup.</div>
  </div></div>`;
  return page("CEDOC – wall dashboard proposal", W, H, body + modal, css);
}

// =====================================================================
// 2) ADMIN / ENCODER – DESKTOP (1920x1080)
// =====================================================================
function adminDesktop() {
  const W = 1920, H = 1080;
  const css = `
  .app{position:absolute;inset:0;display:grid;grid-template-columns:250px 1fr}
  .side{background:#0a1122;border-right:1px solid var(--line);padding:22px 14px;display:flex;flex-direction:column;gap:4px}
  .logo{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:900;letter-spacing:.16em;padding:4px 10px 22px}
  .nav{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:10px;font-size:15px;font-weight:600;color:#cbd5e1}
  .nav.on{background:var(--accentBg);color:#fff;box-shadow:inset 3px 0 0 var(--accent)}
  .nav .b{margin-left:auto;background:#1e293b;border-radius:7px;padding:1px 8px;font-size:13px;font-weight:800}
  .nav .a{margin-left:auto;font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--ink3);border:1px solid var(--line2);border-radius:5px;padding:1px 5px}
  .sec{font-size:11px;font-weight:800;letter-spacing:.12em;color:var(--ink3);padding:16px 12px 6px}
  .user{margin-top:auto;display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:12px}
  .av{width:36px;height:36px;border-radius:50%;background:#1e293b;display:grid;place-items:center;font-weight:800;font-size:13px}
  .mainA{display:grid;grid-template-rows:64px 1fr;min-width:0}
  .top{display:flex;align-items:center;justify-content:space-between;padding:0 24px;border-bottom:1px solid var(--line)}
  .ev{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:700}
  .act{font-size:11px;font-weight:800;letter-spacing:.08em;color:#53c556;background:rgba(10,172,35,.12);border:1px solid rgba(10,172,35,.4);border-radius:6px;padding:2px 7px}
  .cols{display:grid;grid-template-columns:1.12fr 1fr;gap:22px;padding:20px 24px;min-height:0}
  .form{padding:20px 24px;display:flex;flex-direction:column;gap:16px;overflow:hidden}
  .fh h2{font-size:22px;font-weight:800} .fh p{font-size:14px;color:var(--ink2);margin-top:4px}
  .step{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#cbd5e1;margin-bottom:10px}
  .step .n{width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px;letter-spacing:0}
  .chips{display:flex;flex-wrap:wrap;gap:8px}
  .seg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
  .seg div{display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--line2);border-radius:10px;padding:10px;font-weight:700;font-size:14.5px}
  .grid2{display:grid;grid-template-columns:1fr 1.4fr;gap:12px}
  .mini{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);margin-top:10px}
  .mini .ov{position:absolute;right:10px;top:10px;display:flex;gap:8px}
  .mini .loc{position:absolute;left:10px;bottom:10px;background:rgba(15,23,42,.92);border:1px solid var(--line2);border-radius:8px;padding:6px 10px;font-size:13px;font-weight:600;display:flex;gap:6px;align-items:center}
  .opt{display:flex;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:11px 14px;font-size:14.5px;font-weight:600;color:#cbd5e1}
  .opt span.o{font-size:11px;font-weight:800;letter-spacing:.08em;color:var(--ink3);text-transform:uppercase}
  .fbar{margin-top:auto;display:flex;align-items:center;gap:12px;padding-top:14px;border-top:1px solid var(--line)}
  .board{display:flex;flex-direction:column;overflow:hidden}
  .bh{padding:16px 20px 12px;display:flex;flex-direction:column;gap:12px;border-bottom:1px solid var(--line)}
  .tabs{display:flex;gap:6px} .tab{padding:8px 14px;border-radius:9px;font-weight:700;font-size:15px;color:var(--ink2)} .tab.on{background:#1e293b;color:#fff}
  .card{margin:12px 16px 0;border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:var(--panel2)}
  .card.od{box-shadow:inset 3px 0 0 var(--warn)}
  .card .tt{font-size:17px;font-weight:700;margin-top:6px}
  .card .mm{font-size:13.5px;color:var(--ink2);margin-top:3px;display:flex;align-items:center;gap:6px}
  .steps{display:flex;align-items:center;gap:0;margin-top:12px}
  .st{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--ink3)} .st i{width:9px;height:9px;border-radius:50%;border:2px solid #475569;display:block}
  .st.done{color:#cbd5e1} .st.done i{background:#64748b;border-color:#64748b} .st.cur{color:#fff} .st.cur i{background:var(--accent);border-color:var(--accent);box-shadow:0 0 0 3px rgba(51,140,237,.3)}
  .ln{flex:1;height:2px;background:#334155;margin:0 8px;min-width:16px}
  .cb{display:flex;align-items:center;gap:8px;margin-top:12px}
  .cb .btn{padding:7px 12px;font-size:13.5px}
  `;
  const types = ["Medical case", "Trauma", "Heat exhaustion", "Slips and falls", "Road accident", "Lost child", "Missing person", "Fire", "Public disturbance", "Electrical hazard", "Water-related injury", "Clearing operation", "Other"];
  const units = ["EMS", "PNP", "BFP", "CDRRMD", "POSO", "TPMO", "CHO", "PID"];
  const statuses = ["Reported", "Validated", "Response ongoing", "Monitoring"];
  const stepper = cur => `<div class="steps">${statuses.map((s, i) => { const ci = statuses.indexOf(cur); const cls = i < ci ? "done" : i === ci ? "cur" : ""; return `${i ? '<div class="ln"></div>' : ""}<div class="st ${cls}"><i></i>${s}</div>`; }).join("")}</div>`;
  const card = (i) => `
    <div class="card ${i.overdue ? "od" : ""}">
      <div class="row" style="justify-content:space-between">
        <div class="row" style="gap:10px">${sevPill(i.sev, 16, 14)}${i.isNew ? '<span class="tag tag-new">New</span>' : ""}<span class="muted" style="font-size:13.5px;font-weight:600">${i.type}</span></div>
        <div class="tnum" style="font-size:14px;font-weight:800;display:flex;gap:6px;align-items:center;${i.overdue ? "color:var(--warn)" : ""}">${icon("clock", 14, i.overdue ? "#fbb315" : "#94a3b8", 2.4)} Open ${i.open}${i.overdue ? " · no update for 45 min" : ""}</div>
      </div>
      <div class="tt">${i.name}</div>
      <div class="mm">${icon("map-pin", 13, "#94a3b8")} ${i.brgy} · ${i.street} <span class="faint">·</span> ${i.unit} responding</div>
      ${stepper(i.status)}
      <div class="cb"><span class="btn primary">${icon("check", 15, "#fff", 2.6)} Resolve</span><span class="btn">${icon("message-square-plus", 15)} Add update</span><span class="btn ghost">${icon("pencil", 14)} Edit</span>
        <span class="faint" style="margin-left:auto;font-size:12.5px">Logged by <b style="color:#94a3b8">${i.by}</b> · ${i.at}</span></div>
    </div>`;
  const body = `
  <div class="mock" style="top:20px;left:calc(50% + 125px);transform:translateX(-50%)">Proposal mockup · sample data</div>
  <div class="app">
    <aside class="side">
      <div class="logo"><span style="width:11px;height:11px;border-radius:50%;background:var(--crit)"></span>CEDOC</div>
      <div class="nav on">${icon("file-plus-2", 19)} Log incident</div>
      <div class="nav">${icon("list-checks", 19)} Incidents <span class="b tnum">7</span></div>
      <div class="nav">${icon("package", 19)} Resources</div>
      <div class="sec">CEDOC ADMIN</div>
      <div class="nav">${icon("settings-2", 19)} Event setup <span class="a">ADMIN</span></div>
      <div class="nav">${icon("user-cog", 19)} Accounts <span class="a">ADMIN</span></div>
      <div class="sec">VIEW</div>
      <div class="nav">${icon("tv-minimal", 19)} Wall dashboard</div>
      <div class="nav">${icon("layout-dashboard", 19)} KPI analytics</div>
      <div class="user"><div class="av">AD</div><div><div style="font-weight:700;font-size:14px">admin</div><div class="muted" style="font-size:12.5px">CEDOC Admin</div></div><span class="muted" style="margin-left:auto;font-size:12.5px;font-weight:600">Sign out</span></div>
    </aside>
    <section class="mainA">
      <div class="top"><div class="ev">${icon("radio", 18, "#94a3b8")} Metro Manila Film Festival 2026 <span class="act">Active</span> ${icon("chevron-down", 16, "#94a3b8")}</div>
        <div class="row" style="gap:16px;font-size:14px;font-weight:600;color:#cbd5e1"><span class="row" style="gap:7px"><span style="width:8px;height:8px;border-radius:50%;background:var(--good)"></span>Saved to server · 10:41 AM</span><span class="tnum muted">Fri, Dec 18 · 10:42 AM</span></div></div>
      <div class="cols">
        <div class="panel form">
          <div class="fh"><h2>Log an incident</h2><p>Only sections 1–3 are required. Casualties, caller details and notes can be added now or later from the incident card.</p></div>
          <div><div class="step"><span class="n">1</span>What happened <span class="req">*</span></div>
            <div class="chips">${types.map((t, k) => `<span class="chip ${k === 0 ? "on" : ""}">${k === 0 ? icon("check", 14, "#9dc8f7", 2.6) : ""}${t}</span>`).join("")}</div>
            <div class="seg">${Object.keys(SEV).map(s => `<div style="${s === "High" ? `border-color:${SEV[s].c};background:rgba(241,138,89,.12)` : ""}">${icon(SEV[s].ic, 17, SEV[s].c, 2.4)}${s}</div>`).join("")}</div></div>
          <div><div class="step"><span class="n">2</span>Where <span class="req">*</span></div>
            <div class="grid2"><div><div class="lbl">Barangay</div><div class="field">${icon("map-pin", 16, "#94a3b8")} Greenhills <span class="faint" style="margin-left:auto;font-size:12.5px">District 2</span></div></div>
              <div><div class="lbl">Street / landmark</div><div class="field">Ortigas Ave. cor. Wilson St.</div></div></div>
            <div class="mini">${mapSVG({ w: 880, h: 168, pad: 6, labels: true, labelSize: 11, pins: [{ ...INCIDENTS[0], isNew: false, sev: "High", pin: [4, 0] }], pinR: 9, callout: false, showCounts: false, highlight: "Greenhills", focus: ["Greenhills", "West Crame"], labelOnly: ["Greenhills", "West Crame", "Little Baguio", "Addition Hills", "Corazon de Jesus", "Pasadena"] })}
              <div class="ov"><span class="btn" style="padding:7px 12px;font-size:13px">${icon("locate-fixed", 15)} Use my location</span><span class="btn" style="padding:7px 12px;font-size:13px">${icon("crosshair", 15)} Drop pin</span></div>
              <div class="loc">${icon("check", 14, "#53c556", 2.6)} Pin set · 14.6019, 121.0490</div></div></div>
          <div><div class="step"><span class="n">3</span>Response <span class="req">*</span></div>
            <div class="row" style="gap:24px;align-items:flex-start"><div><div class="lbl">Responding unit</div><div class="chips">${units.map((u, k) => `<span class="chip ${k === 0 ? "on" : ""}">${u}</span>`).join("")}</div></div></div>
            <div style="margin-top:10px"><div class="lbl">Status</div><div class="chips">${statuses.map((s, k) => `<span class="chip ${k === 0 ? "on" : ""}">${s}</span>`).join("")}</div></div></div>
          <div><div class="lbl">Optional · add now or later</div><div style="display:grid;grid-template-columns:1.3fr 1fr 1.2fr;gap:10px">
            <div class="opt"><span class="row" style="gap:8px">${icon("plus", 16)} Casualties &amp; evacuation</span></div>
            <div class="opt"><span class="row" style="gap:8px">${icon("plus", 16)} Caller details</span></div>
            <div class="opt"><span class="row" style="gap:8px">${icon("plus", 16)} Notes / first actions</span></div></div></div>
          <div class="fbar"><span class="btn primary" style="padding:12px 26px;font-size:16px">${icon("check", 18, "#fff", 2.6)} Log incident</span><span class="faint" style="font-size:13px">or press Ctrl + Enter</span><span class="btn ghost" style="margin-left:auto">Clear form</span></div>
        </div>
        <div class="panel board">
          <div class="bh"><div class="row" style="justify-content:space-between"><div class="tabs"><span class="tab on">Active <span class="tnum">7</span></span><span class="tab">Resolved <span class="tnum">18</span></span></div>
            <div class="field" style="width:330px;padding:8px 12px">${icon("search", 16, "#94a3b8")}<span class="faint">Search incident, barangay, unit…</span></div></div>
            <div class="chips"><span class="chip on">All</span>${Object.keys(SEV).map(s => `<span class="chip">${icon(SEV[s].ic, 14, SEV[s].c, 2.4)}${s}</span>`).join("")}<span class="chip" style="margin-left:auto">Sort: most severe ${icon("chevron-down", 14)}</span></div></div>
          ${[INCIDENTS[0], INCIDENTS[1], INCIDENTS[2], INCIDENTS[6]].map(card).join("")}
        </div>
      </div>
    </section>
  </div>`;
  return page("CEDOC – admin proposal", W, H, body, css);
}

// =====================================================================
// 3) ENCODER ON A PHONE (3 screens)
// =====================================================================
function phones() {
  const W = 1500, H = 1040;
  const css = `
  .stage{position:absolute;inset:0;padding:26px 40px;display:flex;flex-direction:column}
  .ttl{font-size:24px;font-weight:800} .sub{font-size:15px;color:var(--ink2);margin-top:4px}
  .ph3{display:flex;justify-content:space-between;margin-top:22px}
  .pw{display:flex;flex-direction:column;align-items:center;gap:12px}
  .cap{font-size:15px;font-weight:700;color:#cbd5e1;display:flex;gap:8px;align-items:center} .cap b{width:24px;height:24px;border-radius:50%;background:var(--accent);display:grid;place-items:center;font-size:13px;color:#fff}
  .phone{width:390px;height:844px;border-radius:46px;border:10px solid #1f2937;background:#050b18;position:relative;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.5)}
  .sb{height:40px;display:flex;align-items:center;justify-content:space-between;padding:0 26px;font-size:14px;font-weight:700}
  .ah{padding:6px 18px 12px;display:flex;align-items:center;justify-content:space-between}
  .ah h3{font-size:22px;font-weight:800}
  .evc{font-size:11.5px;font-weight:700;color:#cbd5e1;border:1px solid var(--line2);border-radius:999px;padding:4px 10px;display:flex;gap:6px;align-items:center}
  .sc{padding:0 16px;display:flex;flex-direction:column;gap:12px}
  .pl{font-size:11.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--ink2);margin-bottom:8px}
  .pchips{display:flex;flex-wrap:wrap;gap:7px} .pchips .chip{padding:9px 11px;font-size:14px}
  .sev4{display:grid;grid-template-columns:1fr 1fr;gap:8px} .sev4 div{display:flex;gap:8px;align-items:center;justify-content:center;height:48px;border-radius:12px;border:1px solid var(--line2);font-weight:700;font-size:15px}
  .lc{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--panel)}
  .lc .in{padding:10px 12px;display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600}
  .po{display:flex;justify-content:space-between;align-items:center;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:14.5px;font-weight:600;color:#cbd5e1}
  .cta{position:absolute;left:16px;right:16px;bottom:86px;height:56px;border-radius:14px;background:var(--accent);display:flex;align-items:center;justify-content:center;gap:10px;font-size:17px;font-weight:800;box-shadow:0 -14px 24px #050b18}
  .tb{position:absolute;left:0;right:0;bottom:0;height:74px;border-top:1px solid var(--line);background:#0a1122;display:grid;grid-template-columns:repeat(3,1fr);padding-bottom:10px}
  .tb div{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;color:var(--ink3)} .tb .on{color:#9dc8f7}
  .pc{border:1px solid var(--line);border-radius:16px;background:var(--panel);padding:13px 14px}
  .pc.od{box-shadow:inset 3px 0 0 var(--warn)}
  .pc .t{font-size:16.5px;font-weight:700;margin-top:7px} .pc .m{font-size:13px;color:var(--ink2);margin-top:3px;display:flex;gap:5px;align-items:center}
  .pb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px} .pb .btn{height:44px;font-size:14.5px}
  .segp{display:grid;grid-template-columns:1fr 1fr;background:#0f172a;border:1px solid var(--line);border-radius:12px;padding:4px;margin:0 16px 12px} .segp div{text-align:center;padding:8px;border-radius:9px;font-weight:700;font-size:14px;color:var(--ink2)} .segp .on{background:#1e293b;color:#fff}
  .dim{position:absolute;inset:0;background:rgba(2,6,23,.7)}
  .sheet{position:absolute;left:0;right:0;bottom:0;background:#0f172a;border-top:1px solid var(--line2);border-radius:24px 24px 0 0;padding:10px 18px 26px;display:flex;flex-direction:column;gap:14px}
  .grab{width:44px;height:5px;border-radius:3px;background:#334155;margin:2px auto 4px}
  .ta{border:1px solid var(--line2);border-radius:12px;background:#0b1326;padding:12px;font-size:14.5px;line-height:1.45;color:var(--ink);height:92px}
  .tog{display:flex;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-weight:700;font-size:15px}
  .sw2{width:46px;height:28px;border-radius:999px;background:var(--good);position:relative} .sw2:after{content:"";position:absolute;right:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff}
  `;
  const sbar = `<div class="sb"><span class="tnum">10:42</span><span class="row" style="gap:6px">${icon("radio", 14)}<span style="font-size:12px">5G</span><span style="width:24px;height:12px;border:1.5px solid #cbd5e1;border-radius:3px;position:relative;display:inline-block"><i style="position:absolute;inset:1.5px;right:6px;background:#cbd5e1;border-radius:1px"></i></span></span></div>`;
  const tabbar = on => `<div class="tb">${[["file-plus-2", "Log"], ["list-checks", "Incidents"], ["user-cog", "Account"]].map(([ic, l]) => `<div class="${l === on ? "on" : ""}">${icon(ic, 22, l === on ? "#9dc8f7" : "#64748b")}${l}</div>`).join("")}</div>`;
  const evc = `<span class="evc"><span style="width:7px;height:7px;border-radius:50%;background:var(--good)"></span>MMFF 2026</span>`;
  const pcard = i => `<div class="pc ${i.overdue ? "od" : ""}"><div class="row" style="justify-content:space-between">${sevPill(i.sev, 15, 13.5)}<span class="tnum" style="font-size:13px;font-weight:800;display:flex;gap:5px;align-items:center;${i.overdue ? "color:var(--warn)" : "color:#cbd5e1"}">${icon("clock", 13, i.overdue ? "#fbb315" : "#94a3b8", 2.4)}${i.open}</span></div>
    <div class="t">${i.name}</div><div class="m">${icon("map-pin", 12, "#94a3b8")}${i.brgy} · ${i.status}</div>
    <div class="pb"><span class="btn primary">${icon("check", 16, "#fff", 2.6)} Resolve</span><span class="btn">${icon("message-square-plus", 16)} Update</span></div></div>`;
  const types = ["Medical case", "Trauma", "Heat exhaustion", "Slips and falls", "Road accident", "Lost child"];
  const p1 = `<div class="phone">${sbar}<div class="ah"><h3>Log incident</h3>${evc}</div>
    <div class="sc">
      <div><div class="pl">What happened <span class="req">*</span></div><div class="pchips">${types.map((t, k) => `<span class="chip ${k === 5 ? "on" : ""}">${k === 5 ? icon("check", 14, "#9dc8f7", 2.6) : ""}${t}</span>`).join("")}<span class="chip">More ${icon("chevron-down", 14)}</span></div></div>
      <div><div class="pl">Severity <span class="req">*</span></div><div class="sev4">${Object.keys(SEV).map(s => `<div style="${s === "High" ? `border-color:${SEV[s].c};background:rgba(241,138,89,.12)` : ""}">${icon(SEV[s].ic, 18, SEV[s].c, 2.4)}${s}</div>`).join("")}</div></div>
      <div><div class="pl">Where <span class="req">*</span></div><div class="lc">${mapSVG({ w: 338, h: 94, pad: 4, labels: true, labelSize: 9.5, pins: [{ ...INCIDENTS[2], isNew: false, pin: [-6, 2] }], pinR: 8, callout: false, showCounts: false, highlight: "Corazon de Jesus", focus: ["Corazon de Jesus", "Pedro Cruz"], labelOnly: ["Corazon de Jesus", "Pedro Cruz", "Pasadena", "Balong-Bato", "Rivera"] })}
        <div class="in">${icon("locate-fixed", 16, "#53c556")} Corazon de Jesus · Pinaglabanan St. <span class="faint" style="margin-left:auto;font-size:12px">±12 m</span></div></div></div>
      <div><div class="pl">Responding unit</div><div class="pchips">${["EMS", "PNP", "BFP", "CDRRMD"].map((u, k) => `<span class="chip ${k === 3 ? "on" : ""}">${u}</span>`).join("")}<span class="chip">More</span></div></div>
      <div class="po"><span class="row" style="gap:8px">${icon("plus", 16)} Casualties · caller · notes</span><span class="faint" style="font-size:11px;font-weight:800;letter-spacing:.08em">OPTIONAL</span></div>
    </div>
    <div class="cta">${icon("check", 20, "#fff", 2.8)} Log incident</div>${tabbar("Log")}</div>`;
  const p2 = `<div class="phone">${sbar}<div class="ah"><h3>Incidents</h3>${evc}</div>
    <div class="segp"><div class="on">Active · 7</div><div>Resolved · 18</div></div>
    <div class="sc">${[INCIDENTS[0], INCIDENTS[2], INCIDENTS[6], INCIDENTS[3]].map(pcard).join("")}</div>${tabbar("Incidents")}</div>`;
  const p3 = `<div class="phone">${sbar}<div class="ah"><h3>Incidents</h3>${evc}</div>
    <div class="segp"><div class="on">Active · 7</div><div>Resolved · 18</div></div>
    <div class="sc">${[INCIDENTS[0], INCIDENTS[2]].map(pcard).join("")}</div>${tabbar("Incidents")}
    <div class="dim"></div>
    <div class="sheet"><div class="grab"></div>
      <div><div class="row" style="justify-content:space-between">${sevPill("High", 15, 13.5)}<span class="tnum muted" style="font-size:13px;font-weight:700">Open 18 min</span></div>
        <div style="font-size:18px;font-weight:800;margin-top:6px">Child separated from family</div><div class="muted" style="font-size:13px;margin-top:2px">Corazon de Jesus · Pinaglabanan St.</div></div>
      <div><div class="pl">Status</div><div class="pchips">${["Validated", "Response ongoing", "Monitoring"].map((s, k) => `<span class="chip ${k === 1 ? "on" : ""}">${s}</span>`).join("")}</div></div>
      <div><div class="pl">Update note</div><div class="ta">Child found near the Shrine. Reunited with mother at the lost-child desk, 10:51 AM.</div></div>
      <div class="tog">Mark as resolved<span class="sw2"></span></div>
      <div class="btn primary" style="height:54px;font-size:17px;border-radius:14px">${icon("check", 19, "#fff", 2.8)} Save update</div>
    </div></div>`;
  const body = `
  <div class="mock" style="top:14px;right:24px">Proposal mockup · sample data</div>
  <div class="stage">
    <div class="ttl">Encoder on a phone</div><div class="sub">Same login, same database. Big tap targets, GPS location and one-tap updates for field encoders.</div>
    <div class="ph3">
      <div class="pw">${p1}<div class="cap"><b>1</b>Log an incident in under 30 seconds</div></div>
      <div class="pw">${p2}<div class="cap"><b>2</b>Active incidents, oldest flagged</div></div>
      <div class="pw">${p3}<div class="cap"><b>3</b>Quick update or resolve</div></div>
    </div>
  </div>`;
  return page("CEDOC – encoder phone proposal", W, H, body, css);
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "1-wall-dashboard.html"), dashboard());
fs.writeFileSync(path.join(OUT, "1b-wall-dashboard-directives.html"), dashboard({ directives: true }));
fs.writeFileSync(path.join(OUT, "2-admin-desktop.html"), adminDesktop());
fs.writeFileSync(path.join(OUT, "3-encoder-phone.html"), phones());
console.log("built");
