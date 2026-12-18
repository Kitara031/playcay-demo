/* Routes on a real map: Leaflet with OpenStreetMap tiles (raster, no WebGL needed, no key); paths snapped by BRouter
   on OpenStreetMap. shortcut: the public OSM tile server and brouter.de allow light use only, fine for a demo;
   production runs its own tiles and router (docs/ROUTE_PLANNING.md). */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_CREDIT = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ROUTER = 'https://brouter.de/brouter';
const INK = '#23221e', SUN = '#eaaf06';
const ROUTER_PROFILE = { hiking: 'hiking-mountain', running: 'hiking-mountain', cycling: 'trekking' };
const lineOf = e => e.line || window.ROUTES?.[e.id]?.line || null;
const pinOf = e => window.ROUTES?.[e.id]?.pin || null;
const ll = p => [p[1], p[0]]; // routes are [lon, lat, ele]; Leaflet wants [lat, lon]

function metres(a, b) {
  const r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
// Distance along the line for each point, and climb counted only past 3 m steps so GPS noise doesn't add metres.
function stats(line) {
  let d = 0, up = 0, base = line[0][2] || 0; const at = [0];
  for (let i = 1; i < line.length; i++) {
    d += metres(line[i - 1], line[i]); at.push(d);
    const z = line[i][2] || 0; if (Math.abs(z - base) >= 3) { if (z > base) up += z - base; base = z; }
  }
  return { at, km: Math.round(d / 100) / 10, up: Math.round(up) };
}

// km: the router's full-resolution length; the stored line is thinned, so its own length runs a little short.
function profileSvg(line, id, km) {
  if (!line.some(p => p[2])) return '';
  const { at } = stats(line), W = 620, H = 120, total = at.at(-1) || 1, scale = km ? km * 1000 / total : 1;
  const zs = line.map(p => p[2] || 0), lo = Math.min(...zs), hi = Math.max(...zs), span = Math.max(hi - lo, 30);
  const x = i => (at[i] / total) * W, y = i => H - 14 - ((zs[i] - lo) / span) * (H - 30);
  const d = line.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(i).toFixed(1)}`).join('');
  return `<div class="profile" data-profile="${id}" data-scale="${scale}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Elevation from ${lo} to ${hi} m">
    <path d="${d}L${W},${H}L0,${H}Z" fill="${SUN}" fill-opacity=".22"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <line class="cursor" x1="0" x2="0" y1="0" y2="${H}" stroke="${INK}" stroke-width="1" vector-effect="non-scaling-stroke" opacity="0"/></svg>
    <div class="axis tiny muted"><span>Start</span><span>${hi.toLocaleString()} m high · ${lo.toLocaleString()} m low</span><span>${(total * scale / 1000).toFixed(1)} km</span></div>
    <output class="tip tiny" aria-live="off"></output></div>`;
}

function routeMap(e, id, booked) {
  const line = lineOf(e), pin = pinOf(e);
  if (!line && !pin) return '';
  const note = pin ? (booked ? 'Your court. The court number is in the session chat.' : 'The court area. The exact court is in the chat once you’re confirmed.')
    : booked ? 'Exact meeting point and route. Send the GPX to your watch before you go.' : `Route planned by ${esc(host(e.hostId).name)} on real paths. The meeting point and the GPX for your watch open once you’re confirmed.`;
  return `<div class="route rv"><div class="map" id="map-${id}" data-map="${e.id}" data-booked="${booked ? 1 : ''}" role="img" aria-label="Map of ${esc(e.title)}"></div>
    ${line ? profileSvg(line, id, e.km) : ''}<p class="tiny muted">${note}</p></div>`;
}

const maps = new Map();
function newMap(el) {
  if (!window.L) { el.innerHTML = '<p class="small muted map-off">The map didn’t load. Distance and climb above come from the host’s route.</p>'; return null; }
  // One finger scrolls the page on phones; two fingers or the buttons move the map.
  const m = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, zoomSnap: .25, attributionControl: true });
  m.attributionControl.setPrefix(false); m.zoomControl.setPosition('topright');
  L.tileLayer(TILES, { attribution: TILE_CREDIT, maxZoom: 19 }).addTo(m);
  return m;
}
const dot = (m, p, cls) => L.marker(ll(p), { icon: L.divIcon({ className: 'mk ' + cls, iconSize: null }), keyboard: false, interactive: false }).addTo(m);
function drawLine(m, line) {
  m.routeLayers?.forEach(x => x.remove());
  const pts = line.map(ll);
  m.routeLayers = pts.length > 1 ? [L.polyline(pts, { color: '#fff', weight: 8, opacity: 1, lineJoin: 'round' }).addTo(m), L.polyline(pts, { color: INK, weight: 4, opacity: 1, lineJoin: 'round' }).addTo(m)] : [];
}
const boundsOf = line => L.latLngBounds(line.map(ll));

function mountMaps() {
  for (const [el, m] of maps) if (!el.isConnected) { m.remove(); maps.delete(el); }
  $$('.map[data-map]').forEach(el => {
    if (maps.has(el)) return;
    const e = exp(el.dataset.map), line = lineOf(e), pin = pinOf(e), booked = !!el.dataset.booked;
    const m = newMap(el); if (!m) return; maps.set(el, m);
    if (pin) {
      m.setView(ll(pin), 15);
      booked ? dot(m, pin, 'end') : L.circle(ll(pin), { radius: 250, color: INK, weight: 1.5, fillColor: SUN, fillOpacity: .35 }).addTo(m);
      return;
    }
    m.fitBounds(boundsOf(line), { padding: [28, 28] });
    drawLine(m, line);
    // Before booking the start shows as an area, not a pin: the exact point comes with the confirmation.
    booked ? dot(m, line[0], 'start') : L.circle(ll(line[0]), { radius: 220, color: INK, weight: 1.5, fillColor: SUN, fillOpacity: .35 }).addTo(m);
    dot(m, line.at(-1), 'end');
    hoverProfile(el.id.slice(4), m, line);
    // The page may still be laying out (fonts, reveal), so measure again once it settles.
    setTimeout(() => { m.invalidateSize(); m.fitBounds(boundsOf(line), { padding: [28, 28] }); }, 400);
  });
}
// Moving along the elevation profile moves a dot on the map, the way route apps do.
function hoverProfile(id, m, line) {
  const box = document.querySelector(`[data-profile="${id}"]`); if (!box) return;
  const svg = box.querySelector('svg'), cur = box.querySelector('.cursor'), tip = box.querySelector('.tip'), { at } = stats(line), total = at.at(-1), scale = +box.dataset.scale || 1;
  let here = null;
  const move = ev => {
    const r = svg.getBoundingClientRect(), cx = ev.touches ? ev.touches[0].clientX : ev.clientX, x = Math.min(Math.max(cx - r.left, 0), r.width);
    const want = x / r.width * total; let i = at.findIndex(d => d >= want); if (i < 0) i = line.length - 1;
    cur.setAttribute('x1', x / r.width * 620); cur.setAttribute('x2', x / r.width * 620); cur.setAttribute('opacity', 1);
    tip.textContent = `${(at[i] * scale / 1000).toFixed(1)} km · ${(line[i][2] || 0).toLocaleString()} m`; tip.style.left = Math.min(x, r.width - 96) + 'px';
    here ? here.setLatLng(ll(line[i])) : (here = dot(m, line[i], 'here'));
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('touchmove', move, { passive: true });
  svg.addEventListener('pointerleave', () => { cur.setAttribute('opacity', 0); tip.textContent = ''; here?.remove(); here = null; });
}

function gpxOf(name, line) {
  const pts = line.map(p => `<trkpt lat="${p[1]}" lon="${p[0]}">${p[2] ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Playcay" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${esc(name)}</name></metadata><trk><name>${esc(name)}</name><trkseg>${pts}</trkseg></trk></gpx>`;
}
function downloadGpx(e) {
  const line = lineOf(e); if (!line) return toast('This session has no route file: it’s on a court.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([gpxOf(e.title, line)], { type: 'application/gpx+xml' }));
  a.download = e.id + '.gpx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('GPX saved. Open it in Garmin Connect, Strava, Komoot or Coros to send it to your watch.');
}
function parseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const pts = [...doc.querySelectorAll('trkpt, rtept')].map(p => [+p.getAttribute('lon'), +p.getAttribute('lat'), Math.round(+(p.querySelector('ele')?.textContent || 0))]);
  return pts.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90);
}

/* ---------- Host route builder (application step 2) ---------- */
const BUILD_CENTER = { VN: [103.8438, 22.3364], MX: [-96.7196, 17.0682] };
function builderHtml() {
  return `<div class="field"><span class="lab">Your route</span>
    <div class="map builder" id="builder" aria-label="Route map: tap where you start, then along your way"></div>
    <div class="acts-row" style="margin-top:10px"><button class="btn sm line" type="button" data-bundo>Undo point</button><button class="btn sm line" type="button" data-bclear>Clear</button><label class="btn sm line">Import GPX<input type="file" accept=".gpx" data-bgpx hidden></label></div>
    <span class="hint" id="bstat" aria-live="polite">${app.route?.length > 1 ? routeHint() : 'Tap the map where you start, then along your way. We follow real paths. Or import a GPX from Strava, Komoot or Garmin.'}</span></div>`;
}
const routeHint = () => { const s = stats(app.route); return `${s.km} km · ${s.up.toLocaleString()} m up${app.routeFrom === 'gpx' ? ' · from your GPX' : ''}. Players see this map and profile.`; };
let builder = null;
function mountBuilder() {
  const el = $('#builder'); if (!el) { builder?.remove(); builder = null; return; }
  if (builder && builder.getContainer() === el) return;
  builder?.remove();
  builder = newMap(el); if (!builder) return;
  builder.marks = [];
  const line = app.route?.length > 1 ? app.route : null;
  line ? builder.fitBounds(boundsOf(line), { padding: [24, 24] }) : builder.setView(ll(BUILD_CENTER[app.country] || BUILD_CENTER.VN), 13);
  if (line) drawLine(builder, line);
  (app.pts || []).forEach(pinPoint);
  builder.on('click', ev => {
    if (app.routeFrom === 'gpx') { app.pts = []; app.routeFrom = 'map'; }
    const p = [+ev.latlng.lng.toFixed(5), +ev.latlng.lat.toFixed(5)]; (app.pts ||= []).push(p); pinPoint(p); snap();
  });
  setTimeout(() => builder?.invalidateSize(), 300);
}
function pinPoint(p) { builder.marks.push(dot(builder, p, builder.marks.length ? 'via' : 'start')); }
async function snap() {
  const pts = app.pts || [], stat = $('#bstat');
  if (pts.length < 2) { app.route = []; keepApp(); drawLine(builder, []); stat.textContent = pts.length ? 'Start set. Tap the next point along your way.' : 'Tap the map where you start.'; return; }
  stat.textContent = 'Following the paths…';
  const ask = pts.slice(), n = snap.n = (snap.n || 0) + 1;
  try {
    const r = await fetch(`${ROUTER}?lonlats=${ask.map(p => p.join(',')).join('|')}&profile=${ROUTER_PROFILE[app.sport] || 'hiking-mountain'}&alternativeidx=0&format=geojson`);
    if (!r.ok) throw new Error(r.status);
    const c = (await r.json()).features[0].geometry.coordinates;
    if (n !== snap.n) return; // a newer tap already asked again
    app.route = c.map(p => [+p[0].toFixed(5), +p[1].toFixed(5), Math.round(p[2] || 0)]);
  } catch {
    if (n !== snap.n) return;
    app.route = ask.map(p => [...p, 0]);
    toast('We couldn’t follow paths here, so it’s drawn straight. Import a GPX for the exact route.');
  }
  drawLine(builder, app.route); fillFromRoute();
}
function fillFromRoute() {
  const s = stats(app.route); app.km = String(s.km); app.up = String(s.up); keepApp();
  const k = $('#a-km'), u = $('#a-up'); if (k) k.value = app.km; if (u) u.value = app.up;
  $('#bstat').textContent = routeHint();
}
function builderAct(t) {
  if (!builder) return false;
  if (t.matches('[data-bundo]')) { app.pts?.pop(); builder.marks.pop()?.remove(); snap(); return true; }
  if (t.matches('[data-bclear]')) { app.pts = []; app.route = []; app.routeFrom = 'map'; builder.marks.forEach(m => m.remove()); builder.marks = []; snap(); return true; }
  return false;
}
async function builderGpx(file) {
  if (!file || !builder) return;
  if (file.size > 5e6) return toast('That file is over 5 MB. Export the route only, not the whole activity history.');
  const line = parseGpx(await file.text());
  if (line.length < 2) return toast('No track found in that file. Export it as GPX from Strava, Komoot or Garmin and try again.');
  app.route = line; app.pts = []; app.routeFrom = 'gpx'; builder.marks.forEach(m => m.remove()); builder.marks = [];
  drawLine(builder, line); builder.fitBounds(boundsOf(line), { padding: [24, 24] }); fillFromRoute();
}
