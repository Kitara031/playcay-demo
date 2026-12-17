{
// Playcay prototype: one page, hash routes, a browser-local "database" seeded from data.js.
// shortcut: localStorage stands in for Supabase (docs/BACKEND.md); the real build swaps db.get/save for API calls.
const KEY = 'playcay.v4'; // v4: seed gained chats, alerts and a second player; old demo data starts fresh
const S = window.SEED;
const clone = o => JSON.parse(JSON.stringify(o));
let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || clone(S); } catch { db = clone(S); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const resetDb = () => { db = clone(S); save(); };
db.session ||= { as: 'visitor' };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view'), bar = $('#bar');
const SPORT = S.sports;
const FLAG = { VN: 'Vietnam', MX: 'Mexico' };
const host = id => db.hosts.find(h => h.id === id);
const exp = id => db.experiences.find(e => e.id === id);
const me = () => db.users.find(u => u.id === db.session.me);
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const money = n => n ? '$' + n : 'Free';
const FEE = 0.1; // example service fee shown on its own line, never baked into the host's price
const initials = n => n.split(' ').map(w => w[0]).join('').slice(0, 2);

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'confetti';
  c.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#eaaf06', '#23221e', '#9b5430', '#fffaf3'][i % 4]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random()}s"></i>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 3200);
}

/* ---------- Header, demo switcher ---------- */
const ROLES = [['visitor', 'Visitor'], ['emma', 'Player'], ...(window.EXTRA_ROLES || []), ['minh', 'Host'], ['admin', 'Playcay team']];
function setRole(as) {
  db.session = { as, me: as === 'minh' ? 'minh-user' : db.users.some(u => u.id === as) ? as : db.session.me && as === 'visitor' ? null : null };
  if (as === 'minh' && !db.users.find(u => u.id === 'minh-user')) db.users.push({ id: 'minh-user', name: 'Minh', email: 'minh@example.com', home: 'Sa Pa, VN', photo: 'img/p-minh.jpg', role: 'host', hostId: 'minh', joined: '2026-03-01', sports: { hiking: 'H3 · 18 km+, 1,200 m up', cycling: 'C3 · 100 km, 1,500 m up' }, strava: null, trips: [], stamps: [] });
  save();
  location.hash = as === 'admin' ? 'admin' : as === 'minh' ? 'host-dash' : as === 'emma' ? 'me' : 'home';
  render();
}
function renderDemo() {
  $('#demo').innerHTML = `<button type="button" class="demo-k" aria-label="Switch who you view as">View as</button>` + ROLES.map(([k, l]) => `<button type="button" data-role="${k}" aria-pressed="${db.session.as === k}">${l}</button>`).join('');
}
function renderBar(route) {
  const u = me();
  const link = (h, l) => `<a href="#${h}" ${route === h ? 'aria-current="page"' : ''}>${l}</a>`;
  bar.innerHTML = `
    <a class="logo" href="#home" aria-label="Playcay home"><img src="brand/playcay-mark${bar.classList.contains('over') ? '-light' : ''}.svg" alt=""><img class="word" src="brand/playcay-wordmark${bar.classList.contains('over') ? '-light' : ''}.svg" alt="Playcay"></a>
    <nav id="nav">${link('explore', 'Experiences')}${link('unlock', 'Coming next')}${link('become-host', 'Become a host')}${link('brand', 'Brand')}${u ? '' : link('join', 'Join')}</nav>
    <div class="acts">
      ${u ? `<a class="inbox-btn" href="#inbox" aria-label="Inbox${unreadCount(u) ? ', ' + unreadCount(u) + ' new' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 6h16v12H4z M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${unreadCount(u) ? `<i>${unreadCount(u)}</i>` : ''}</a>` : ''}
      ${u ? `<a class="avatar" href="#${u.role === 'host' ? 'host-dash' : 'me'}" aria-label="Your profile">${u.photo ? `<img class="avatar" src="${u.photo}" alt="">` : esc(initials(u.name))}</a>`
          : `<a class="btn sm sun hide-m" href="#join">Create your profile</a>`}
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="trail" aria-label="Open menu"><span></span><span></span></button>
    </div>`;
}
// The menu is a route: each page is a stop, the sole marks where you are.
function renderTrail(route) {
  const u = me(), open = db.experiences.reduce((n, e) => n + e.slots.filter(x => x[3] < x[2]).length, 0);
  const stops = [
    ['home', 'Start', 'Travel, play, belong', 'img/hero-hike.jpg'],
    ['explore', 'Experiences', `${open} dates open with local hosts`, 'img/sapa.jpg'],
    ['unlock', 'Coming next', 'Places that open when enough of you want them', 'img/dalat.jpg'],
    ['become-host', 'Become a host', 'Your weekend route, someone’s best day', 'img/campfire.jpg'],
    u ? [u.role === 'host' ? 'host-dash' : 'me', 'Your journey', 'Requests, stamps and your level', 'img/hero-run.jpg'] : ['join', 'Create your profile', 'Two minutes, four sports', 'img/hero-run.jpg'],
    ['brand', 'Brand', 'The doorway and the sole', 'img/oaxaca.jpg']];
  const here = Math.max(0, stops.findIndex(x => x[0] === route));
  $('#trail').innerHTML = `
    <figure class="tr-photo">${stops.map((x, i) => `<img src="${x[3]}" alt="" class="${i === here ? 'on' : ''}" loading="lazy">`).join('')}<figcaption>${stops[here][2]}</figcaption></figure>
    <nav class="tr-route" aria-label="Pages"><svg class="line" preserveAspectRatio="none" viewBox="0 0 20 100" aria-hidden="true"><path d="M10 0V100" vector-effect="non-scaling-stroke"/></svg><img class="tr-sole" src="brand/playcay-sole.svg" alt="">
      <ol>${stops.map((x, i) => `<li class="${i === here ? 'here' : ''}"><a href="#${x[0]}" data-stop="${i}" ${i === here ? 'aria-current="page"' : ''}><span class="km">KM ${(i * 1.4).toFixed(1)}</span><b>${x[1]}</b><small>${x[2]}</small></a></li>`).join('')}</ol></nav>
    <div class="tr-foot"><span class="tag">TRAVEL · PLAY · BELONG</span><span>Vietnam and Mexico first · playcay.co</span></div>`;
  $('#trail').dataset.here = here;
}
function setMenu(o) {
  bar.classList.toggle('open', o); document.body.classList.toggle('menu-open', o);
  const t = $('.menu-btn', bar); t?.setAttribute('aria-expanded', o); t?.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
  const lt = o || bar.classList.contains('over'); $$('.logo img', bar).forEach((i, k) => i.src = `brand/playcay-${k ? 'wordmark' : 'mark'}${lt ? '-light' : ''}.svg`);
  const tr = $('#trail');
  if (window.Motion) Motion.menu(tr, o); else { tr.hidden = !o; tr.classList.toggle('on', o); tr.style.clipPath = 'none'; }
  if (o) $('.tr-route a[aria-current]', tr)?.focus({ preventScroll: true });
}
function setOver(on) {
  const was = bar.classList.contains('over');
  bar.classList.toggle('over', on); bar.classList.toggle('solid', !on);
  if (was !== on) $$('.logo img', bar).forEach((i, k) => i.src = `brand/playcay-${k ? 'wordmark' : 'mark'}${on ? '-light' : ''}.svg`);
}

/* ---------- Shared pieces ---------- */
const badge = () => `<span class="badge"><img src="brand/playcay-mark.svg" alt="">Playcay host</span>`;
function expCard(e) {
  const h = host(e.hostId), left = e.slots.reduce((n, s) => n + (s[2] - s[3] > 0 ? 1 : 0), 0);
  return `<a class="card rv" href="#exp-${e.id}">
    <div class="ph"><img src="${e.img}" alt="${esc(e.title)}" loading="lazy"><div class="chips"><span class="chip">${SPORT[e.sport].name}</span><span class="chip sun">${esc(e.level)}</span></div></div>
    <div class="host-line"><img class="face" src="${h.photo}" alt=""><div><b>${esc(h.name)}</b> <span class="muted small">· ${esc(e.city)}, ${FLAG[e.country]}</span></div></div>
    <h3>${esc(e.title)}</h3>
    <p class="local-tag">${esc(e.local)}</p>
    <div class="meta"><span>${e.km ? `${e.km} km · ${e.up.toLocaleString()} m up` : `${e.hours} h on court`}</span><b>${money(e.price)} <span class="muted small">/ person</span></b></div>
    <span class="tiny muted">${left ? `${left} dates open` : 'Full: join the waitlist'}</span>
  </a>`;
}
function routeSvg(pts, id) {
  if (!pts) return '';
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0] * 6 + 10},${p[1] * 1.6 + 10}`).join(' ');
  return `<div class="route"><svg viewBox="0 0 620 180" role="img" aria-label="Planned route profile">
    <path d="${d}" fill="none" stroke="#e2d5c4" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="line" id="rl-${id}" d="${d}" fill="none" stroke="#23221e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${pts[0][0] * 6 + 10}" cy="${pts[0][1] * 1.6 + 10}" r="8" fill="#eaaf06" stroke="#23221e" stroke-width="3"/>
    <circle cx="${pts.at(-1)[0] * 6 + 10}" cy="${pts.at(-1)[1] * 1.6 + 10}" r="8" fill="#23221e"/>
  </svg><p class="tiny muted">Planned route drawn by the host. The full GPX opens after your seat is confirmed.</p></div>`;
}
function footer() {
  return `<footer><div class="wrap cols">
    <div><img src="brand/playcay-wordmark-light.svg" alt="Playcay" style="height:34px;margin-bottom:14px"><p>Travel · Play · Belong.<br>Vietnam and Mexico first.</p><p class="tiny" style="margin-top:14px;opacity:.7">Prototype with example hosts and data.</p></div>
    <div><h4>Play</h4><a href="#explore">Experiences</a><a href="#unlock">Coming next</a><a href="#join">Create your profile</a></div>
    <div><h4>Host</h4><a href="#become-host">Become a host</a><a href="#host-apply">Apply</a><a href="#host-dash">Host dashboard</a></div>
    <div><h4>Playcay</h4><a href="#brand">Brand guideline</a><a href="#admin">Team console</a></div>
  </div></footer>`;
}

/* ---------- Home ---------- */
// [photo, sport, where the photo is] — the four sports are the headline, so nobody reads the hero as one sport.
const HERO = [['img/hero-hike.jpg', 'Hiking', 'Village paths, Sierra Norte'], ['img/hero-run.jpg', 'Running', 'Dawn loops with local crews'], ['img/hero-ride.jpg', 'Cycling', 'Club roads and mountain passes'], ['img/hero-pickle.jpg', 'Pickleball', '6 am doubles with the regulars']];
// Logo accent: the sole from the mark walks across the page, left foot, right foot.
const prints = (n = 7, cls = '') => `<div class="prints ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="brand/playcay-sole.svg" alt="" class="${i % 2 ? 'r' : 'l'}">`).join('')}</div>`;
function home() {
  const total = Object.values(db.interests).reduce((n, c) => n + c.VN + c.MX, 0);
  return `
  <section class="door" aria-label="Playcay">
    <div class="door-win">${HERO.map((h, i) => `<img src="${h[0]}" alt="" class="${i ? '' : 'on'}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>`).join('')}</div>
    <div class="wrap in">
      <h1 class="sl"><span class="sr">Hiking, running, cycling and pickleball with locals.</span>${HERO.map((h, i) => `<button type="button" class="sl-s" data-slide="${i}" aria-pressed="${!i}" aria-hidden="true" tabindex="-1">${h[1]}</button>`).join('')}<span class="sl-w" aria-hidden="true">with locals.</span></h1>
      <p class="lead">A verified local takes you along on the trail, road or court they’d be on anyway. Vietnam and Mexico first.</p>
      <div class="cta"><a class="btn sun" href="#join">Create your player profile</a><a class="link light" href="#explore">See experiences →</a></div>
    </div>
    <p class="door-cap" id="doorCap">${HERO[0][2]}</p>
  </section>

  <section>${prints()}<div class="wrap">
    <div class="sec-head"><h2 data-split>From outsider<br>to teammate.</h2><p class="muted">No tours, no guides with flags. A host who lives there takes you along on their own Saturday.</p></div>
    <div class="steps">
      ${[['img/hero-run.jpg', 'Tell us how you play', 'Four sports, your level in plain numbers, a link to your Strava. Two minutes.'], ['img/sapa.jpg', 'Pick a host’s date', 'Every host is checked by our team: ID, references, a video call and a trial session.'], ['img/food-vn.jpg', 'Play, eat, stay a night', 'Some hosts add a home meal or a registered homestay. Each stamp goes in your Playcay passport.']].map(([img, t, d], i) => `<div class="step rv"><div class="ph"><img src="${img}" alt="" loading="lazy"><b>${i + 1}</b></div><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}
    </div>
  </div></section>

  <section class="hsports" style="padding:0"><div class="head"><h2 data-split>Four sports.<br>One profile.</h2><p style="max-width:30em;color:#bdb9b0"><b class="count-up" data-n="${total}" style="color:#f7f5f0">${total.toLocaleString()}</b> players have registered interest. Pick yours and we tell you the day a host opens near your trip.</p></div>
    <div class="track">${Object.entries(SPORT).map(([k, s], i) => `<a class="panel-s" href="#join" data-sport="${k}"><img src="${s.img}" alt="" loading="lazy"><span class="n">0${i + 1} / 04</span><h3>${s.name}</h3><span>${(db.interests[k].VN + db.interests[k].MX).toLocaleString()} interested · Vietnam ${db.interests[k].VN} · Mexico ${db.interests[k].MX}</span></a>`).join('')}</div>
  </section>
  <div class="marquee" aria-hidden="true"><div class="track">${['Hà Giang', 'Oaxaca', 'Sa Pa', 'Barrancas del Cobre', 'Hà Nội', 'Sierra Norte', 'Thảo Điền'].map(p => `<span>${p}</span><b>✦</b>`).join('')}</div></div>

  <section><div class="wrap">
    <div class="sec-head"><h2 data-split>The way locals<br>already play.</h2><a class="btn sm ghost" href="#explore">All experiences</a></div>
    <div class="rail">${db.experiences.map(expCard).join('')}</div>
  </div></section>

  <section style="padding-top:0"><div class="wrap countries">
    <div class="country rv"><img src="img/sapa.jpg" alt="" loading="lazy"><span class="chip sun" style="justify-self:start;align-self:flex-start">Vietnam</span><h2>Terraces, passes and 5:30 lake loops.</h2><ul>${['Hà Nội', 'Sa Pa', 'Hà Giang', 'Ho Chi Minh City', 'Đà Lạt soon'].map(c => `<li class="chip">${c}</li>`).join('')}</ul><a class="btn light sm" href="#explore" data-country="VN" style="align-self:flex-start">Vietnam hosts</a></div>
    <div class="country rv"><img src="img/sierranorte.jpg" alt="" loading="lazy"><span class="chip sun" style="align-self:flex-start">Mexico</span><h2>Canyon paths, village trails, Sunday rides.</h2><ul>${['Oaxaca', 'Sierra Norte', 'Barrancas del Cobre', 'Mexico City soon'].map(c => `<li class="chip">${c}</li>`).join('')}</ul><a class="btn light sm" href="#explore" data-country="MX" style="align-self:flex-start">Mexico hosts</a></div>
  </div></section>

  <section class="night"><div class="wrap trust">
    <div class="rv"><h2 data-split>The badge means<br>we met them.</h2><p class="muted" style="margin:16px 0 26px">Anyone can apply to host. Only people who pass every check get the Playcay host badge.</p>
      <ul class="checks">${[['ID checked by our verification partner', 'We keep the result, never the document.'], ['Two references and a video call', 'Someone in their sport vouches for them.'], ['A trial session with our team', 'We play the route before you do.'], ['First aid for trails and roads', 'Required for hikes, runs and rides.'], ['Meals and stays only with the papers', 'A stay shows up only once its licence is on file.']].map(([a, b], i) => `<li><i>${i + 1}</i><div><b>${a}</b><br><span class="muted">${b}</span></div></li>`).join('')}</ul></div>
    <div class="badge-big rv" data-stamp><div class="host-line"><img class="face" src="img/p-lucia.jpg" alt="" style="width:64px;height:64px"><div><h3>Lucía</h3><span class="muted small">Sierra Norte, Oaxaca</span></div></div>${badge()}<p>29 sessions · 4.98 from players · Spanish, English, some Zapotec</p><a class="btn sm" href="#host-lucia">See Lucía’s profile</a></div>
  </div></section>

  <section><div class="wrap strava">
    <div class="rv"><h2>Bring your Strava. Keep it yours.</h2><p class="muted" style="margin:16px 0 22px">Paste your Strava profile link and hosts see a “Strava linked” mark with a button to your profile. If you connect your account, we use your recent runs and rides to suggest your level, and only you see that.</p>
      <p class="small"><b>Your journey is ours to show:</b> every session a host confirms adds a stamp and a host-checked level to your Playcay profile.</p></div>
    <div class="phone rv"><div class="scr">
      <div class="host-line"><span class="avatar">EC</span><div><b>Emma Carter</b><br><span class="tiny muted">San Diego · joined Dec 2026</span></div></div>
      <div class="strava-ok"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fc5200" d="M15.4 17.9l-2.1-4.1h-3.1l5.2 10.2 5.2-10.2h-3.1zM10.3 0L3.3 13.8h4.2l2.8-5.5 2.8 5.5h4.1z"/></svg><div><b>Strava linked</b><br><span class="tiny">Opens Emma’s Strava profile</span></div></div>
      <div class="lvl"><b>Running · R3</b><span class="tiny muted">Checked by host Mai after Hoàn Kiếm at 5:30</span></div>
      <div class="passport">${['Hà Nội', 'Sa Pa', 'Oaxaca', '?'].map((p, i) => `<div class="stamp ${i < 2 ? 'got' : ''}" style="${i < 2 ? 'color:var(--ink)' : ''}">${p}</div>`).join('')}</div>
    </div></div>
  </div></section>

  <section class="sunband">${prints(7, 'ink')}<div class="wrap closing">
    <img class="tile" src="brand/playcay-icon.svg" alt="" data-bounce>
    <h2 data-split>Your next trip has<br>a team waiting.</h2>
    <p style="max-width:32em">Make your profile now. We tell you the day a host opens on your dates, and early players get first pick of seats.</p>
    <div class="cta" style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center"><a class="btn" href="#join">Create your player profile</a><a class="btn ghost" href="#become-host">Host in your town</a></div>
  </div></section>
  ${footer()}`;
}
function startHero() {
  clearInterval(startHero.t);
  const imgs = $$('.door-win img'), lines = $$('.door .sl-s');
  if (!imgs.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0;
  const go = n => {
    if (!imgs[0].isConnected) return clearInterval(startHero.t);
    i = (n + imgs.length) % imgs.length;
    imgs.forEach((im, k) => im.classList.toggle('on', k === i));
    // Re-adding .run restarts the underline timer on the sport that is playing.
    lines.forEach((l, k) => { l.setAttribute('aria-pressed', k === i); l.classList.remove('run'); });
    void lines[i].offsetWidth; if (!still) lines[i].classList.add('run');
    $('#doorCap').textContent = HERO[i][2];
  };
  const restart = () => { clearInterval(startHero.t); if (!still) startHero.t = setInterval(() => go(i + 1), 4800); };
  lines.forEach((l, k) => { l.onclick = () => { go(k); restart(); }; l.onmouseenter = () => { if (matchMedia('(hover: hover)').matches) { go(k); restart(); } }; });
  // Swipe sideways on the photo to change sport on a phone.
  let x0 = null; const door = $('.door');
  door.ontouchstart = e => { x0 = e.touches[0].clientX; };
  door.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) { go(i + (dx < 0 ? 1 : -1)); restart(); } };
  go(0); restart();
}

/* ---------- Explore ---------- */
const filt = { sport: 'all', country: 'all', month: 'all' };
function explore() {
  const list = db.experiences.filter(e => (filt.sport === 'all' || e.sport === filt.sport) && (filt.country === 'all' || e.country === filt.country) && (filt.month === 'all' || e.slots.some(s => s[0].startsWith(filt.month))));
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-f="${k}" data-v="${v}" aria-pressed="${filt[k] === v}">${l}</button>`).join('')}</div>`;
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div><h1 style="font-size:clamp(40px,5vw,64px)">Experiences</h1><p class="muted">Hosted by verified locals. Prices are the host’s, per person.</p></div>${db.session.as === 'visitor' ? '<a class="btn sm sun" href="#join">Get matched to your level</a>' : ''}</div>
    <div class="filters">${seg('sport', [['all', 'All sports'], ...Object.entries(SPORT).map(([k, s]) => [k, s.name])])}${seg('country', [['all', 'Both countries'], ['VN', 'Vietnam'], ['MX', 'Mexico']])}
      <label class="sr" for="fm">Month</label><select class="pill" id="fm"><option value="all">Any month</option>${['2027-01', '2027-02', '2027-03'].map(m => `<option value="${m}" ${filt.month === m ? 'selected' : ''}>${new Date(m + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></div>
    ${list.length ? `<div class="grid3">${list.map(expCard).join('')}</div>`
      : `<div class="empty"><h3>No host for that mix yet.</h3><p class="muted">Register interest and we email you the day one opens. Most destinations open at 30 players.</p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="btn sm sun" href="#unlock">See what opens next</a><button class="btn sm ghost" type="button" data-clear>Clear filters</button></div></div>`}
  </div></div>${footer()}`;
}

/* ---------- Unlock (register interest loop) ---------- */
function unlock() {
  const u = me(), mine = u?.unlocks || [];
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div><h1 style="font-size:clamp(40px,5vw,64px)">Coming next</h1><p class="muted" style="max-width:36em">A destination opens when enough players want it. Add your name, bring a friend, and the first players in get first pick of the host’s dates.</p></div></div>
    <div class="grid3">${db.unlocks.map(x => { const has = x.have + (mine.includes(x.id) ? 1 : 0); return `<div class="card rv">
      <div class="ph arch"><img src="${x.img}" alt="" loading="lazy"><div class="chips"><span class="chip">${SPORT[x.sport].name}</span><span class="chip ink">${FLAG[x.country]}</span></div></div>
      <h3>${esc(x.city)}</h3>
      <div class="meter" aria-label="${has} of ${x.need} players"><i style="width:${Math.min(100, has / x.need * 100)}%"></i></div>
      <div class="meta"><span><b>${has}</b> of ${x.need} players</span><span class="muted">${x.need - has} to open</span></div>
      ${mine.includes(x.id) ? `<button class="btn sm ghost" type="button" data-share="${x.id}">You’re in · Invite a friend</button>` : `<button class="btn sm" type="button" data-want="${x.id}">I want this</button>`}
    </div>`; }).join('')}</div>
  </div></div>${footer()}`;
}

/* ---------- Experience detail ---------- */
let pick = { slot: null, addons: [] };
function expView(id) {
  const e = exp(id); if (!e) return notFound();
  const h = host(e.hostId), u = me();
  const offered = e.addons.filter(a => a.licence !== 'missing');
  const mine = u && db.requests.find(r => r.expId === e.id && r.userId === u.id && r.status !== 'declined');
  return `
  <div class="exp-hero"><img src="${e.img}" alt=""><div class="wrap"><div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap"><span class="chip">${SPORT[e.sport].name}</span><span class="chip sun">Level ${esc(e.level)}</span><span class="chip ink">${esc(e.city)}, ${FLAG[e.country]}</span></div><h1 style="font-size:clamp(38px,6vw,76px);max-width:14ch">${esc(e.title)}</h1></div></div>
  <div class="wrap exp-body">
    <div>
      <p style="font-size:21px;max-width:34em" class="rv">${esc(e.local)}</p>
      <div class="facts rv">${[e.km ? [e.km + ' km', 'Distance'] : [e.hours + ' h', 'On court'], e.up != null ? [e.up.toLocaleString() + ' m', 'Climb'] : [esc(e.level), 'DUPR range'], [e.hours + ' h', 'With the host'], [e.max, 'Players max']].map(([b, s]) => `<div class="fact"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      ${routeSvg(e.route, e.id)}
      <h3 class="rv" style="margin-bottom:14px">Your host</h3>
      <a class="panel rv" href="#host-${h.id}" style="text-decoration:none;grid-template-columns:72px 1fr;align-items:center"><img src="${h.photo}" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover"><div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3>${esc(h.name)}</h3>${badge()}</div><p class="muted small">${h.sessions} sessions · ${h.rating} from players · ${esc(h.langs)}</p></div><p style="grid-column:1/-1">${esc(h.bio)}</p></a>
      <h3 class="rv" style="margin:34px 0 12px">Good to know</h3>
      <ul class="rv soles"><li>Your level is checked against the host’s range before they confirm. If it is a stretch, they suggest a better date.</li><li>Weather call by the host the evening before. Moved for free, or refunded in full.</li><li>${e.addons.some(a => a.licence === 'missing') ? 'This host is still filing papers for a stay, so it is not offered yet.' : 'Meals and stays listed here have their papers on file with Playcay.'}</li></ul>
    </div>
    <aside class="side" id="book">
      ${mine ? `<h3>You’re on the list</h3><p><span class="status ${mine.status === 'confirmed' ? 'ok' : 'wait'}">${mine.status === 'confirmed' ? 'Confirmed by ' + esc(h.name) : 'Waiting for ' + esc(h.name)}</span></p><p class="muted small">${fmtDate(e.slots[mine.slot][0])} · ${e.slots[mine.slot][1]}</p><a class="btn" href="#me">Open my journey</a>` : `
      <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font:600 30px var(--display)">${money(e.price)}</b><span class="muted small">per person</span></div>
      <div class="lab" style="font-weight:700">Pick a date</div>
      <div class="slots">${e.slots.map((s, i) => { const left = s[2] - s[3]; return `<button class="slot" type="button" data-slot="${i}" aria-pressed="${pick.slot === i}" ${left ? '' : 'disabled'}><b>${fmtDate(s[0])} · ${s[1]}</b><span class="left">${left ? left + ' left of ' + s[2] : 'Full'}</span></button>`; }).join('')}</div>
      ${offered.length ? `<div><div class="lab" style="font-weight:700;margin-bottom:4px">Add from ${esc(h.name)}</div>${offered.map(a => `<label class="addon"><input type="checkbox" data-addon="${a.id}" ${pick.addons.includes(a.id) ? 'checked' : ''}><span>${esc(a.label)}${a.licence === 'verified' ? '<br><span class="tiny muted">Papers on file with Playcay</span>' : ''}</span><b>${money(a.price)}</b></label>`).join('')}</div>` : ''}
      <div id="sum"></div>
      <button class="btn sun" type="button" id="reqBtn" ${pick.slot == null ? 'disabled' : ''}>${u ? 'Request to join' : 'Create profile to request'}</button>
      <p class="note">You pay only when ${esc(h.name)} confirms. Free cancellation up to 7 days before.</p>`}
    </aside>
  </div>
  ${mine ? '' : `<div class="sticky-cta"><div><b>${money(e.price)}</b> <span class="muted small">/ person</span></div><a class="btn sun sm" href="#book" data-scroll>Choose a date</a></div>`}
  <div style="height:80px"></div>${footer()}`;
}
function sumHtml(e) {
  if (pick.slot == null) return '';
  const add = e.addons.filter(a => pick.addons.includes(a.id)).reduce((n, a) => n + a.price, 0);
  const sub = e.price + add, fee = Math.round(sub * FEE);
  return `<div class="row"><span>Session</span><span>$${e.price}</span></div>${add ? `<div class="row"><span>Add-ons</span><span>$${add}</span></div>` : ''}<div class="row"><span>Playcay service fee</span><span>$${fee}</span></div><div class="total"><span>Total</span><span>$${sub + fee}</span></div>`;
}

/* ---------- Host profile ---------- */
function hostView(id) {
  const h = host(id); if (!h) return notFound();
  const list = db.experiences.filter(e => e.hostId === id);
  const next = list.flatMap(e => e.slots.filter(x => x[3] < x[2]).map(x => [x, e])).sort((a, b) => a[0][0] < b[0][0] ? -1 : 1)[0];
  const checks = ['ID checked against a government document', 'Two local references called', 'Video call with the Playcay team', 'Trial session with a team member', 'First-aid course on file'];
  return `<div class="hp">
    <header class="hp-cover"><img src="${list[0]?.img || h.photo}" alt="" fetchpriority="high"><div class="wrap hp-id">
      <img class="hp-face" src="${h.photo}" alt="${esc(h.name)}">
      <div><p class="hp-where">${esc(h.city)} · ${FLAG[h.country]}</p><h1>${esc(h.name)}</h1>${badge()}</div></div></header>
    <div class="wrap">
      <div class="hp-stats">${[[h.sessions, 'sessions hosted'], [h.rating, 'from players'], [h.since, 'host since'], [h.langs.split(',').length, 'languages']].map(([b, l]) => `<div><b>${b}</b><span>${l}</span></div>`).join('')}</div>
      <div class="hp-grid">
        <div class="hp-main">
          <blockquote class="hp-story rv">“${esc(h.bio)}”</blockquote>
          <h2 data-split>On ${esc(h.name)}’s routes</h2><div class="grid3">${list.map(expCard).join('')}</div>
          <h2 data-split>What players say</h2>
          <div class="hp-reviews">${(h.reviews || []).map(([n, c, t]) => `<figure class="panel rv"><div class="stars" aria-label="5 stars">★★★★★</div><blockquote>${esc(t)}</blockquote><figcaption><b>${esc(n)}</b> · ${esc(c)}</figcaption></figure>`).join('')}</div>
        </div>
        <aside class="hp-side">
          ${next ? `<div class="panel dark"><span class="tiny" style="opacity:.7">Next open date</span><b class="hp-next">${fmtDate(next[0][0])} · ${next[0][1]}</b><span class="small" style="opacity:.8">${esc(next[1].title)} · ${next[0][2] - next[0][3]} seats left</span><a class="btn sun" href="#exp-${next[1].id}">Request a seat</a></div>` : ''}
          <div class="panel"><b>Track record</b><div class="trk">${[[(h.track?.repeat ?? 0) + '%', 'players come back'], [h.track?.reply || '—', 'usual reply'], [h.track?.cancels ?? 0, 'cancellations']].map(([b, l]) => `<div><b>${b}</b><span class="tiny muted">${l}</span></div>`).join('')}</div>${h.strava ? `${sBadge(h.strava)}${stravaBtn(h.strava, 'See ' + esc(h.name) + '’s Strava')}` : ''}</div>
          <div class="panel"><b>Checked by Playcay</b><ul class="soles">${checks.map(c => `<li>${c}</li>`).join('')}</ul></div>
          <div class="panel"><b>Plays</b><div style="display:flex;gap:6px;flex-wrap:wrap">${h.sports.map(x => `<span class="chip line">${SPORT[x].name}</span>`).join('')}</div><b>Speaks</b><p class="small">${esc(h.langs)}</p></div>
        </aside>
      </div>
    </div>
  </div>${footer()}`;
}

/* ---------- Join wizard (player profile) ---------- */
const JOIN_ART = ['img/hero-run.jpg', 'img/hikers-peak.jpg', 'img/sierranorte.jpg', 'img/ride-mountain.jpg', 'img/campfire.jpg'];
const JOIN_Q = ['Strangers on the trail at 7, friends by lunch.', 'Same level, same pace, no awkward first mile.', 'Tell us when. We tell you who.', 'Your miles already say who you are.', 'One profile. Every trip from here.'];
let draft = (() => { try { return JSON.parse(sessionStorage.getItem('pc.join')) || null; } catch { return null; } })() || { step: 0, sports: [], levels: {}, countries: [], month: '', strava: '', name: '', email: '', home: '' };
const keepDraft = () => { try { sessionStorage.setItem('pc.join', JSON.stringify(draft)); } catch {} };
function join() {
  const st = draft.step, N = 5;
  const prog = `<div class="prog" aria-label="Step ${st + 1} of ${N}">${Array.from({ length: N }, (_, i) => `<i class="${i < st ? 'done' : i === st ? 'now' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (st === 0) body = `<h2>What do you love to play?</h2><p class="muted">Pick one or more. You can add sports later.</p>
    <div class="pick">${Object.entries(SPORT).map(([k, s]) => `<button type="button" data-pick="${k}" aria-pressed="${draft.sports.includes(k)}"><img src="${s.img}" alt="">${s.name}</button>`).join('')}</div>`;
  if (st === 1) body = `<h2>How do you play?</h2><p class="muted">Honest is best: hosts match the pace to the group.</p>
    <div class="levels">${draft.sports.map(k => `<div class="lvl"><div class="lvl-h"><img src="${SPORT[k].img}" alt=""><div><b>${SPORT[k].name}</b><span class="small muted">${SPORT[k].scaleNote}</span></div></div><div class="lvl-opts ${SPORT[k].scale.some(l => l.includes(' · ')) ? '' : 'short'}" role="group" aria-label="${SPORT[k].name} level">${SPORT[k].scale.map(l => { const [c, d] = l.split(' · '); return `<button type="button" data-lvl="${k}" data-v="${esc(l)}" aria-pressed="${draft.levels[k] === l}"><b>${esc(c)}</b>${d ? `<span>${esc(d)}</span>` : ''}</button>`; }).join('')}</div></div>`).join('')}</div>`;
  if (st === 2) body = `<h2>Where are you heading?</h2><p class="muted">We use this to tell you when a host opens on your dates.</p>
    <div class="pick">${[['VN', 'Vietnam', 'img/hagiang.jpg'], ['MX', 'Mexico', 'img/oaxaca.jpg']].map(([k, l, im]) => `<button type="button" data-ctry="${k}" aria-pressed="${draft.countries.includes(k)}"><img src="${im}" alt="">${l}</button>`).join('')}</div>
    <div class="field"><label for="jm">When, roughly?</label><select id="jm"><option value="">Not sure yet</option>${['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].map(m => `<option value="${m}" ${draft.month === m ? 'selected' : ''}>${new Date(m + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></div>`;
  if (st === 3) { const id = stravaId(draft.strava); body = `<h2>Link your Strava</h2><p class="muted">Optional, and it helps hosts say yes faster.</p>
    <div class="field"><label for="js">Your Strava profile link</label><input id="js" inputmode="url" autocomplete="url" placeholder="strava.app.link/… or strava.com/athletes/…" value="${esc(draft.strava)}"><span class="hint">In the Strava app: You › Share profile › Copy link.</span>${draft.strava && !id ? '<span class="err">That doesn’t look like a Strava profile link.</span>' : ''}</div>
    ${id ? `<div class="strava-ok"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fc5200" d="M15.4 17.9l-2.1-4.1h-3.1l5.2 10.2 5.2-10.2h-3.1zM10.3 0L3.3 13.8h4.2l2.8-5.5 2.8 5.5h4.1z"/></svg><div><b>Strava linked</b><br><span class="tiny">${id === 'pending' ? 'Share link saved. We open it once to find your athlete page.' : 'Athlete ' + esc(id)}</span></div></div>
    <div class="panel" style="background:var(--cream)"><b>Want a level suggestion?</b><p class="small muted">Connect with Strava and we read your last 90 days to suggest your level. Only you see it; hosts only see “Strava linked”.</p><button class="btn sm ghost" type="button" data-oauth>Connect with Strava</button></div>` : ''}`; }
  if (st === 4) body = `<h2>Last bit: who are you?</h2><p class="muted">Hosts see your first name, sports and levels. Never your email.</p>
    <div class="field"><label for="jn">Full name</label><input id="jn" autocomplete="name" value="${esc(draft.name)}" required></div>
    <div class="field"><label for="je">Email</label><input id="je" type="email" autocomplete="email" value="${esc(draft.email)}" required><span class="hint">We send one email when a host opens on your dates. That’s it.</span></div>
    <div class="field"><label for="jh">Home city</label><input id="jh" autocomplete="address-level2" value="${esc(draft.home)}" placeholder="San Diego, US"></div>`;
  const ok = [draft.sports.length > 0, draft.sports.every(k => draft.levels[k]), draft.countries.length > 0, !draft.strava || !!stravaId(draft.strava), /\S+@\S+\.\S+/.test(draft.email) && draft.name.trim().length > 1][st];
  return `<div class="wiz"><div class="art"><img src="${JOIN_ART[st]}" alt=""><blockquote>${JOIN_Q[st]}</blockquote></div>
    <form class="form" id="joinForm" novalidate>${prog}${body}
      <div class="wiz-nav">${st ? '<button class="link" type="button" data-back>Back</button>' : '<a class="link" href="#home">Cancel</a>'}<button class="btn ${st === 4 ? 'sun' : ''}" type="submit" ${ok ? '' : 'disabled'}>${st === 3 && !draft.strava ? 'Skip for now' : st === 4 ? 'Create my profile' : 'Continue'}</button></div>
    </form></div>`;
}
// A Strava share link (strava.app.link) is resolved server-side to /athletes/<id>; a direct profile URL carries the id.
function stravaId(v) {
  v = (v || '').trim(); if (!v) return null;
  const m = v.match(/^(?:https?:\/\/)?(?:www\.)?strava\.com\/athletes\/(\d{1,12})(?:[/?#].*)?$/i); if (m) return m[1];
  if (/^(?:https?:\/\/)?strava\.app\.link\/[A-Za-z0-9]{6,20}\/?$/.test(v)) return 'pending';
  return null;
}
// A share link opens as it is (Strava resolves it in the app or on the web); a profile URL is rebuilt from its id.
function stravaHref(st) {
  if (!st) return null;
  if (st.athleteId && st.athleteId !== 'pending') return 'https://www.strava.com/athletes/' + st.athleteId;
  return /^https?:\/\//i.test(st.url) ? st.url : 'https://' + st.url;
}
const STRAVA_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 17.9l-2.1-4.1h-3.1l5.2 10.2 5.2-10.2h-3.1zM10.3 0L3.3 13.8h4.2l2.8-5.5 2.8 5.5h4.1z"/></svg>';
const stravaBtn = (st, label = 'Open on Strava') => st ? `<a class="btn sm strava-btn" href="${esc(stravaHref(st))}" target="_blank" rel="noopener noreferrer">${STRAVA_SVG}${label}</a>` : '';
// Verified = the account that signed in with Strava is the one in the link. A pasted link alone proves nothing.
const sBadge = st => !st ? '' : st.verified ? `<span class="sv">${STRAVA_SVG}Strava verified</span>` : `<span class="sv off">${STRAVA_SVG}Strava linked, not verified</span>`;
function stravaPanel(st, who, dark) {
  if (!st) return `<form class="pp-link" data-sform="${who}"><label class="tiny" for="ps-${who}">Link your Strava</label><div style="display:flex;gap:8px"><input id="ps-${who}" inputmode="url" placeholder="strava.app.link/… or strava.com/athletes/…" required><button class="btn sm sun" type="submit">Link</button></div><span class="tiny ${dark ? '' : 'muted'}">In the Strava app: Profile, Share, Copy link.</span></form>`;
  return `<div class="sp">${sBadge(st)}<div style="display:flex;gap:8px;flex-wrap:wrap">${stravaBtn(st)}${st.verified ? '' : `<button class="btn sm ${dark ? 'ghost' : 'line'}" type="button" data-sverify="${who}">Verify with Strava</button>`}</div>
    <span class="tiny ${dark ? '' : 'muted'}">${st.verified ? (who === 'host' ? 'Players see your Strava as verified on your profile.' : 'Hosts see your Strava as verified on every request.') : 'Sign in with Strava once so we can confirm this account is yours.'}</span></div>`;
}
function historyList(items, empty) {
  if (!items?.length) return `<p class="muted small">${empty}</p>`;
  return items.map(x => { const e = exp(x.exp), h = host(x.host); return `<div class="hist"><img src="${h.photo}" alt=""><div><b>${esc(e.title)}</b><span class="small muted">${fmtDate(x.date)} · hosted by ${esc(h.name)}</span><blockquote>“${esc(x.note)}”</blockquote></div></div>`; }).join('');
}
function playerView(id) {
  const u = db.users.find(x => x.id === id); if (!u) return notFound();
  const first = esc(u.name.split(' ')[0]);
  return `<div class="page"><div class="wrap" style="max-width:980px">
    <section class="pp">
      <div class="pp-face">${u.photo ? `<img src="${u.photo}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</div>
      <div class="pp-who"><p class="hp-where">Player · ${esc(u.home || '')}</p><h1>${esc(u.name)}</h1>
        <p class="small" style="opacity:.75">${(u.history || []).length} ${(u.history || []).length === 1 ? 'session' : 'sessions'} with Playcay · joined ${new Date((u.joined || '2026-12-01') + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p></div>
      <div class="pp-strava">${u.strava ? `${sBadge(u.strava)}${stravaBtn(u.strava, 'See ' + first + '’s Strava')}<span class="tiny" style="opacity:.7">Activities open on Strava, under ${first}’s own privacy settings.</span>` : '<span class="tiny" style="opacity:.7">No Strava linked yet.</span>'}</div>
    </section>
    <div class="pp-sports">${Object.entries(u.sports).map(([k, l]) => `<div class="pp-sport rv"><img src="${SPORT[k].img}" alt="" loading="lazy"><div><span class="tiny">${SPORT[k].name}</span><b>${esc(l.split(' · ')[0])}</b><span class="small">${esc(l.split(' · ')[1] || SPORT[k].scaleNote)}</span><span class="lvl-tag ${u.checked?.[k] ? 'ok' : ''}">${u.checked?.[k] ? 'Checked by host' : 'Self-declared'}</span></div></div>`).join('')}</div>
    ${me() && playedWith(me()).includes(u) ? `<div class="panel" style="margin-bottom:22px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span class="small">You played together, so you can message ${first}.</span><button class="btn sm sun" type="button" data-dm="${u.id}">Message ${first}</button></div>` : ''}
    <div class="panel"><h3>Played with Playcay</h3>${historyList(u.history, `${first} hasn’t played a Playcay session yet. After each one, the host adds a line here.`)}</div>
  </div></div>${footer()}`;
}
function finishJoin() {
  const id = 'u' + Date.now().toString(36);
  const sid = stravaId(draft.strava);
  db.users.push({ id, name: draft.name.trim(), email: draft.email.trim(), home: draft.home.trim(), photo: null, role: 'player', joined: new Date().toISOString().slice(0, 10), sports: draft.levels, strava: draft.strava ? { url: draft.strava.trim(), athleteId: sid, connected: false } : null, trips: draft.countries.map(c => ({ country: c, month: draft.month })), stamps: [], unlocks: [] });
  draft.sports.forEach(k => draft.countries.forEach(c => db.interests[k][c]++));
  db.session = { as: 'emma', me: id, fresh: true };
  save(); draft = { step: 0, sports: [], levels: {}, countries: [], month: '', strava: '', name: '', email: '', home: '' }; keepDraft();
  location.hash = 'me'; confetti();
}

/* ---------- Player dashboard ---------- */
function meView() {
  const u = me(); if (!u) return gate('Make your profile to see your journey.', 'join', 'Create your profile');
  const fields = [u.name, u.email, u.home, Object.keys(u.sports).length, u.strava, u.trips.length, u.photo];
  const pct = Math.round(fields.filter(Boolean).length / fields.length * 100);
  const reqs = db.requests.filter(r => r.userId === u.id);
  const matches = db.experiences.filter(e => u.sports[e.sport] && u.trips.some(t => t.country === e.country));
  const places = ['Hà Nội', 'Sa Pa', 'Hà Giang', 'Ho Chi Minh City', 'Oaxaca', 'Sierra Norte, Oaxaca', 'Barrancas del Cobre', 'Mexico City'];
  const got = new Set((u.stamps || []).map(s => s[1]));
  const countries = new Set((u.stamps || []).map(s => places.indexOf(s[1]) > 3 ? 'MX' : 'VN'));
  const goals = [['1', 'First session with a host', got.size >= 1], ['2', 'Play two sports', new Set((u.stamps || []).map(s => s[0])).size >= 2], ['VN', 'A stamp in both countries', countries.size >= 2], ['5', 'Five places in your passport', got.size >= 5]];
  return `<div class="page"><div class="wrap">
    ${db.session.fresh ? `<div class="done-card rv" style="margin-bottom:22px"><div class="pass-head"><h2 style="font-size:clamp(28px,3.4vw,40px)">You’re in, ${esc(u.name.split(' ')[0])}.</h2><img src="brand/playcay-mark-light.svg" alt="" style="width:56px"></div><p>${matches.length ? `${matches.length} hosts already match your sports and trip.` : 'No host matches yet. We email you the day one opens.'} Players who complete their profile get confirmed about twice as often.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn sun sm" href="#explore">See your matches</a><button class="btn ghost sm" type="button" data-invite>Invite a teammate</button></div></div>` : ''}
    <section class="pp">
      <div class="pp-face">${u.photo ? `<img src="${u.photo}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</div>
      <div class="pp-who"><p class="hp-where">My journey · ${esc(u.home || 'Home city not set')}</p><h1>${esc(u.name)}</h1><button class="btn sm ghost pp-edit" type="button" data-editprofile>Edit profile</button>
        <p class="small" style="opacity:.75">Joined ${new Date((u.joined || '2026-12-01') + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} · ${(u.stamps || []).length} ${(u.stamps || []).length === 1 ? "session" : "sessions"} played · ${u.trips.length} ${u.trips.length === 1 ? "trip" : "trips"} planned</p></div>
      <div class="pp-strava">${stravaPanel(u.strava, 'me', true)}</div>
    </section>
    <div class="pp-sports">${Object.entries(u.sports).map(([k, l]) => `<div class="pp-sport rv"><img src="${SPORT[k].img}" alt="" loading="lazy"><div><span class="tiny">${SPORT[k].name}</span><b>${esc(l.split(' · ')[0])}</b><span class="small">${esc(l.split(' · ')[1] || SPORT[k].scaleNote)}</span><span class="lvl-tag ${u.checked?.[k] ? 'ok' : ''}">${u.checked?.[k] ? 'Checked by host' : 'Self-declared'}</span></div></div>`).join('')}</div>
    <div class="dash">
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel dark"><div style="display:flex;justify-content:space-between;align-items:center"><h3>Playcay passport</h3><span class="tiny" style="opacity:.7">${got.size} of ${places.length} places</span></div>
          <div class="passport">${places.map(p => got.has(p) ? `<button class="stamp got" type="button" data-stamp="${esc(p)}">${esc(p)}</button>` : `<div class="stamp">${esc(p)}</div>`).join('')}</div>
          <p class="tiny" style="opacity:.7;margin:12px 0 0">A host stamps it when you play. Tap a stamp to see that session.</p></div>
        <div class="panel"><h3>Played with Playcay</h3>${historyList(u.history, 'Your first session shows here, with a line from your host. Hosts read this before they confirm you.')}</div>
        <div class="panel"><h3>Requests</h3>${reqs.length ? reqs.map(r => { const e = exp(r.expId); return `<div class="row"><a href="#exp-${e.id}" style="text-decoration:none"><b>${esc(e.title)}</b><br><span class="small muted">${fmtDate(e.slots[r.slot][0])} · ${e.slots[r.slot][1]} · with ${esc(host(e.hostId).name)}</span></a><span class="status ${{ confirmed: 'ok', requested: 'wait', declined: 'no', done: 'ok' }[r.status]}">${{ confirmed: 'Confirmed', requested: 'Waiting for host', declined: 'Host suggests another date', done: 'Played · stamped' }[r.status]}</span></div>`; }).join('')
          : `<p class="muted">Nothing booked yet. ${matches.length} experiences match you right now.</p><a class="btn sm" href="#explore" style="justify-self:start">Find a date</a>`}</div>
        <div class="panel"><h3>Matched to you</h3><div class="rail">${(matches.length ? matches : db.experiences.slice(0, 3)).map(expCard).join('')}</div></div>
      </div>
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel"><b>How hosts see you</b><div class="pp-card"><div class="pp-face sm">${u.photo ? `<img src="${u.photo}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</div><div><b>${esc(u.name.split(' ')[0])}</b><span class="small muted">${Object.entries(u.sports).map(([k, l]) => SPORT[k].name + ' ' + l.split(' ·')[0]).join(' · ')}</span><span class="small muted">${(u.history || []).length} Playcay ${(u.history || []).length === 1 ? 'session' : 'sessions'}</span>${sBadge(u.strava)}</div>${u.strava ? `<a class="pp-mini" href="${esc(stravaHref(u.strava))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(u.name.split(' ')[0])} on Strava">${STRAVA_SVG}</a>` : ''}</div><p class="tiny muted">Your email and home city stay private until a host confirms you.</p><a class="link small" href="#player-${u.id}">See your public profile</a></div>
        <div class="panel"><div style="display:flex;justify-content:space-between"><b>Profile</b><b>${pct}%</b></div><div class="meter"><i style="width:${pct}%"></i></div><p class="small muted">${pct < 100 ? `Add ${!u.photo ? 'a photo' : !u.strava ? 'your Strava link' : 'your home city'} to reach 100%. Hosts confirm complete profiles first.` : 'Complete. Hosts see everything they need.'}</p></div>
        <div class="panel"><b>Next stamps</b><div class="goals">${goals.map(([i, l, ok]) => `<div class="goal ${ok ? 'got' : ''}"><i>${ok ? '✓' : i}</i><span>${l}</span></div>`).join('')}</div></div>
        <div class="panel"><b>Your trips</b>${u.trips.map(t => `<div class="row"><span>${FLAG[t.country]}</span><span class="muted small">${t.month ? new Date(t.month + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Dates open'}</span></div>`).join('') || '<p class="muted small">No trip yet.</p>'}<a class="link small" href="#unlock">Vote for the next destination</a></div>
        <div class="panel"><b>People you played with</b>${playedWith(u).map(o => { const s1 = (o.history || []).find(x => (u.history || []).some(y => y.exp === x.exp && y.date === x.date)), nt = o.trips[0];
          return `<div class="pw">${face(o)}<div><a href="#player-${o.id}"><b>${esc(o.name)}</b></a><span class="tiny muted">${esc(exp(s1.exp).title)} · ${fmtDate(s1.date)}</span>${nt ? `<span class="small">Heading to ${FLAG[nt.country]}${nt.month ? ' · ' + new Date(nt.month + '-15').toLocaleDateString('en-US', { month: 'long' }) : ''}</span>` : ''}</div>
            <div class="acts-row"><button class="btn sm line" type="button" data-dm="${o.id}">Message</button><button class="btn sm sun" type="button" data-crew="${o.id}">Plan a trip together</button></div></div>`; }).join('') || '<p class="small muted">After your first session, the people you played with show here. Message them and plan the next trip together.</p>'}</div>
        <div class="panel"><b>Chats</b>${threadList(u, 'A chat opens when a host confirms your date.')}</div>
        <div class="panel"><b>Bring a teammate</b><p class="small muted">When a friend joins with your link, you both jump the waitlist for new hosts.</p><button class="btn sm ghost" type="button" data-invite>Copy invite link</button></div>
      </div>
    </div>
  </div></div>${footer()}`;
}

/* ---------- Become a host + application ---------- */
function becomeHost() {
  return `<section class="hero" style="height:86svh"><div class="slides"><img class="on" src="img/campfire.jpg" alt=""></div><div class="wrap in"><p class="tagline">HOST ON PLAYCAY</p><h1 style="max-width:13ch">Your weekend route is someone’s best day abroad.</h1><p class="lead">Set your dates, your group size and your route. Keep doing what you already do, with players who came a long way to join you.</p><div class="cta"><a class="btn sun" href="#host-apply">Apply to host</a><a class="btn ghost" href="#host-lucia">Meet a host</a></div></div></section>
  <section><div class="wrap">
    <div class="sec-head rv"><h2>How you become a Playcay host</h2><p class="muted">About ten days from application to badge. We do the checks with you, not to you.</p></div>
    <div class="steps" style="grid-template-columns:repeat(4,minmax(0,1fr))">${[['Apply', '15 minutes: you, your sport, the route you’d share.'], ['Video call', '20 minutes with Playcay. References in your sport.'], ['Trial session', 'We join your route once, like a real player.'], ['Badge', 'You publish dates. Players request, you confirm.']].map(([a, b], i) => `<div class="step rv"><b>${i + 1}</b><h3>${a}</h3><p class="muted">${b}</p></div>`).join('')}</div>
  </div></section>
  <section class="paper"><div class="wrap trust">
    <div class="rv"><h2>You set the price. We show it as yours.</h2><p class="muted" style="margin:16px 0">Players see your price, and our service fee on its own line. Paid out after each session.</p><ul class="checks">${[['Meals and stays are optional', 'Offer them once your licence is on file with us: in Vietnam a registered household business and, for stays, the security certificate; in Mexico your RFC and local permit.'], ['Your ID is checked by a partner', 'We keep the pass/fail result, never the document.'], ['Players are matched to your level', 'You see their sports, levels and Strava link before you confirm.']].map(([a, b], i) => `<li><i>${i + 1}</i><div><b>${a}</b><br><span class="muted">${b}</span></div></li>`).join('')}</ul></div>
    <img class="rv" src="img/food-mx.jpg" alt="" style="border-radius:28px;aspect-ratio:4/5;object-fit:cover">
  </div></section>
  <section class="sunband"><div class="wrap closing"><h2>Ready to take players along?</h2><a class="btn" href="#host-apply">Start your application</a></div></section>${footer()}`;
}
const APP_ART = ['img/hammock.jpg', 'img/mtb.jpg', 'img/hagiang.jpg', 'img/food-vn.jpg', 'img/hikers-peak.jpg'];
const APP_Q = ['Start with you.', 'Show us how you play.', 'The route you already love.', 'Meals and stays, done right.', 'Safety first, then the fun.'];
let app = (() => { try { return JSON.parse(sessionStorage.getItem('pc.app')) || null; } catch { return null; } })() || { step: 0, name: '', city: '', country: 'VN', langs: '', phone: '', sport: '', proof: '', story: '', title: '', local: '', meet: '', km: '', up: '', max: '6', price: '', days: [], time: '06:00', meal: false, stay: false, licence: '', firstaid: false, agree: false };
const keepApp = () => { try { sessionStorage.setItem('pc.app', JSON.stringify(app)); } catch {} };
function apply() {
  if (app.sent) return appStatus();
  const st = app.step, N = 5, f = (id, label, attrs = '', hint = '') => `<div class="field"><label for="a-${id}">${label}</label><input id="a-${id}" data-a="${id}" value="${esc(app[id])}" ${attrs}>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  let body = '';
  if (st === 0) body = `<h2>About you</h2>${f('name', 'Full name', 'autocomplete="name"')}<div class="two">${f('city', 'Town or city')}<div class="field"><label for="a-country">Country</label><select id="a-country" data-a="country"><option value="VN" ${app.country === 'VN' ? 'selected' : ''}>Vietnam</option><option value="MX" ${app.country === 'MX' ? 'selected' : ''}>Mexico</option></select></div></div>${f('langs', 'Languages you can host in', 'placeholder="Vietnamese, English"')}${f('phone', 'Phone (WhatsApp or Zalo)', 'type="tel" autocomplete="tel"', 'Only Playcay sees this.')}`;
  if (st === 1) body = `<h2>Your sport</h2><div class="pick">${Object.entries(SPORT).map(([k, s]) => `<button type="button" data-asport="${k}" aria-pressed="${app.sport === k}"><img src="${s.img}" alt="">${s.name}</button>`).join('')}</div>${f('proof', 'Proof of level', 'placeholder="DUPR id, Strava link, race results"', 'Anything we can check. A link is best.')}<div class="field"><label for="a-story">How long, with whom, how often?</label><textarea id="a-story" data-a="story">${esc(app.story)}</textarea></div>`;
  if (st === 2) body = `<h2>Your experience</h2>${f('title', 'Give it a name', 'placeholder="The terrace path to Tả Van"')}${f('local', 'What makes it the local way?', 'placeholder="The path my family walks to market"')}${f('meet', 'Meeting point', 'placeholder="Tả Van bridge, by the café"')}${app.sport !== 'pickleball' ? `<div class="two">${f('km', 'Distance (km)', 'inputmode="decimal"')}${f('up', 'Climb (m)', 'inputmode="numeric"')}</div><div class="field"><span class="lab">Planned route</span><input type="file" accept=".gpx,.fit,.tcx" aria-label="Upload a GPX file"><span class="hint">GPX from Strava, Komoot or Garmin. Players see a profile, the file after they are confirmed.</span></div>` : ''}<div class="two">${f('max', 'Players per session', 'inputmode="numeric"')}${f('price', 'Your price per person (USD)', 'inputmode="numeric"')}</div><div class="field"><span class="lab">Days you usually go</span><div class="seg">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<button type="button" data-day="${d}" aria-pressed="${app.days.includes(d)}">${d}</button>`).join('')}</div></div>${f('time', 'Start time', 'type="time"')}`;
  if (st === 3) body = `<h2>Meals and stays</h2><p class="muted">Optional. Many hosts start with the sport only and add these later.</p>
    <label class="addon"><input type="checkbox" data-ab="meal" ${app.meal ? 'checked' : ''}><span><b>I’d like to offer a meal</b><br><span class="small muted">A home-cooked lunch or dinner after the session.</span></span><span></span></label>
    <label class="addon"><input type="checkbox" data-ab="stay" ${app.stay ? 'checked' : ''}><span><b>I’d like to offer a night’s stay</b><br><span class="small muted">Your homestay, guesthouse or a cabaña you run.</span></span><span></span></label>
    ${app.meal || app.stay ? `<div class="panel" style="background:var(--cream)"><b>What we need before we can show it</b><p class="small">${app.country === 'VN' ? 'Vietnam: household business registration (đăng ký hộ kinh doanh)' + (app.stay ? ', the security and order certificate for accommodation, and you register foreign guests’ stays (khai báo lưu trú) each night.' : '. Food hygiene paperwork if your ward asks for it.') : 'Mexico: your RFC (registered with SAT)' + (app.stay ? ', your state or municipal hospedaje permit, and the Registro Nacional de Turismo where it applies.' : ' and the local permit your municipio requires for food.')}</p><div class="field"><label for="a-lic">Upload your papers</label><input id="a-lic" type="file" accept="image/*,.pdf" data-lic><span class="hint">${app.licence ? 'Attached: ' + esc(app.licence) : 'You can send them later. Your sport goes live first.'}</span></div></div>` : ''}`;
  if (st === 4) body = `<h2>Safety and agreement</h2>
    <div class="panel" style="background:var(--cream)"><b>ID check</b><p class="small">After you submit, you get a link from our verification partner to scan your ID and take a selfie. Playcay keeps the result, never the document.</p></div>
    <label class="addon"><input type="checkbox" data-ab="firstaid" ${app.firstaid ? 'checked' : ''}><span><b>I hold a first-aid certificate</b><br><span class="small muted">Required for hiking, running and cycling. No certificate yet? We point you to a one-day course.</span></span><span></span></label>
    <label class="addon"><input type="checkbox" data-ab="agree" ${app.agree ? 'checked' : ''}><span><b>I agree to the Playcay host standards</b><br><span class="small muted">I play along and share my route. I don’t run tours or carry players’ money. I cancel for weather, never for fewer players.</span></span><span></span></label>`;
  const ok = [app.name.trim() && app.city.trim(), app.sport && app.story.trim(), app.title.trim() && app.price, true, app.agree][st];
  return `<div class="wiz"><div class="art"><img src="${APP_ART[st]}" alt=""><blockquote>${APP_Q[st]}</blockquote></div>
    <form class="form" id="appForm" novalidate><div class="prog">${Array.from({ length: N }, (_, i) => `<i class="${i < st ? 'done' : i === st ? 'now' : ''}"></i>`).join('')}</div>${body}
      <div class="wiz-nav">${st ? '<button class="link" type="button" data-back>Back</button>' : '<a class="link" href="#become-host">Cancel</a>'}<button class="btn ${st === 4 ? 'sun' : ''}" type="submit" ${ok ? '' : 'disabled'}>${st === 4 ? 'Submit application' : 'Continue'}</button></div></form></div>`;
}
function appStatus() {
  const a = db.hostApps.find(x => x.id === app.sent) || { status: 'submitted' };
  const stage = { submitted: 0, in_review: 1, needs_info: 1, approved: 3, rejected: 1 }[a.status];
  return `<div class="page"><div class="wrap" style="max-width:760px">
    <img src="brand/playcay-mark.svg" alt="" style="width:80px;margin-bottom:18px"><h1 style="font-size:clamp(38px,5vw,60px)">${a.status === 'approved' ? 'You’re a Playcay host.' : 'Application sent.'}</h1>
    <p class="muted" style="margin:14px 0 28px">${a.status === 'approved' ? 'Your badge is live. Add your first dates.' : a.status === 'needs_info' ? 'We need one more thing from you: ' + esc(a.note || '') : 'We reply within 3 working days. Watch for the ID-check link in your messages.'}</p>
    <div class="panel">${['Submitted', 'ID check and video call', 'Trial session', 'Badge and first dates'].map((s, i) => `<div class="row"><span><b>${s}</b></span><span class="status ${i < stage ? 'ok' : i === stage ? 'wait' : ''}">${i < stage ? 'Done' : i === stage ? (a.status === 'needs_info' ? 'Needs info' : 'Now') : 'Next'}</span></div>`).join('')}</div>
    <p class="small muted" style="margin-top:18px">Prototype: switch to “Playcay team” below to review this application.</p>
    ${a.status === 'approved' ? '<a class="btn sun" href="#host-dash">Open host dashboard</a>' : '<button class="link" type="button" data-newapp>Start another application</button>'}
  </div></div>`;
}

/* ---------- Host dashboard ---------- */
function hostDash() {
  const u = me(); const h = u?.hostId && host(u.hostId);
  if (!h) return gate('This page is for Playcay hosts.', 'become-host', 'Become a host');
  const mine = db.experiences.filter(e => e.hostId === h.id);
  const reqs = db.requests.filter(r => mine.some(e => e.id === r.expId));
  const earned = reqs.filter(r => ['confirmed', 'done'].includes(r.status)).reduce((n, r) => n + exp(r.expId).price, 0);
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div class="host-line"><img class="face" src="${h.photo}" alt="" style="width:64px;height:64px"><div><h1 style="font-size:clamp(34px,4vw,52px)">Hi ${esc(h.name)}</h1>${badge()}</div></div><button class="btn sun" type="button" data-addslot>Open a new date</button></div>
    <div class="kpis">${[[reqs.filter(r => r.status === 'requested').length, 'Requests to answer'], [mine.reduce((n, e) => n + e.slots.filter(s => s[0] >= '2027-01-01').length, 0), 'Open dates'], ['$' + earned, 'Confirmed earnings'], [h.rating, 'Player rating']].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
    <div class="dash">
      <div class="panel"><h3>Requests</h3>${reqs.length ? reqs.map(r => { const e = exp(r.expId), p = db.users.find(x => x.id === r.userId); return `<div class="row" style="flex-wrap:wrap"><div><a href="#player-${p?.id}"><b>${esc(p?.name.split(' ')[0] || 'Player')}</b></a> · ${esc(e.title)}<br><span class="small muted">${fmtDate(e.slots[r.slot][0])} · ${Object.entries(p?.sports || {}).map(([k, l]) => SPORT[k].name + ' ' + l.split(' ·')[0]).join(', ')} · ${(p?.history || []).length} Playcay ${(p?.history || []).length === 1 ? 'session' : 'sessions'}${p?.strava ? ` · <a class="strava-a" href="${esc(stravaHref(p.strava))}" target="_blank" rel="noopener noreferrer">Strava${p.strava.verified ? ' ✓' : ''} ↗</a>` : ''}${r.addons.length ? ' · + ' + r.addons.join(', ') : ''}</span></div>${r.status === 'requested' ? `<div class="acts-row"><button class="btn sm" type="button" data-rq="${r.id}" data-to="confirmed">Confirm</button><button class="btn sm ghost" type="button" data-rq="${r.id}" data-to="declined">Suggest another date</button></div>` : r.status === 'confirmed' ? `<button class="btn sm sun" type="button" data-rq="${r.id}" data-to="done">Mark played + check level</button>` : `<span class="status ${r.status === 'done' ? 'ok' : 'no'}">${r.status === 'done' ? 'Played' : 'Date suggested'}</span>`}</div>`; }).join('') : '<p class="muted">No requests yet. Players see your dates in Experiences.</p>'}</div>
      <div style="display:grid;gap:22px;align-content:start"><div class="panel"><h3>Session chats</h3>${threadList(me(), 'Confirm a player and a chat for that date opens here.')}</div><div class="panel"><h3>Your Strava</h3>${stravaPanel(h.strava, 'host')}</div>
      <div class="panel"><h3>Your dates</h3>${mine.map(e => `<div><b>${esc(e.title)}</b>${e.slots.map(s => `<div class="row"><span class="small">${fmtDate(s[0])} · ${s[1]}</span><span class="small"><b>${s[3]}</b> of ${s[2]} booked</span></div>`).join('')}</div>`).join('')}</div></div>
    </div>
  </div></div>`;
}
function slotDrawer() {
  const mine = db.experiences.filter(e => e.hostId === me().hostId);
  openDrawer(`<h2 style="font-size:32px">Open a new date</h2>
    <form id="slotForm" style="display:grid;gap:16px">
      <div class="field"><label for="s-e">Experience</label><select id="s-e">${mine.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('')}</select></div>
      <div class="two"><div class="field"><label for="s-d">Date</label><input id="s-d" type="date" min="2027-01-01" required value="2027-02-20"></div><div class="field"><label for="s-t">Start</label><input id="s-t" type="time" value="07:00" required></div></div>
      <div class="two"><div class="field"><label for="s-c">Players</label><input id="s-c" type="number" min="1" max="12" value="6" required></div><div class="field"><label for="s-m">Meeting point</label><input id="s-m" value="Tả Van bridge"></div></div>
      <div class="field"><span class="lab">Route for this date</span><input type="file" accept=".gpx" aria-label="Upload GPX"><span class="hint">Leave empty to reuse the experience’s route.</span></div>
      <div class="acts-row"><button class="btn sun" type="submit">Publish date</button><button class="btn ghost" type="button" data-close>Cancel</button></div>
    </form>`);
}

/* ---------- Admin console ---------- */
let atab = 'overview';
function admin() {
  if (db.session.as !== 'admin') return gate('The team console is for Playcay staff.', 'home', 'Back home', true);
  const pending = db.hostApps.filter(a => !['approved', 'rejected'].includes(a.status));
  const tabs = [['overview', 'Overview'], ['apps', 'Host applications', pending.length], ['requests', 'Requests', db.requests.filter(r => r.status === 'requested').length], ['players', 'Players'], ['experiences', 'Experiences'], ['interest', 'Interest']];
  let body = '';
  const totI = Object.values(db.interests).reduce((n, c) => n + c.VN + c.MX, 0);
  if (atab === 'overview') body = `<h1 style="font-size:40px">Good morning</h1><p class="muted">Example numbers.</p>
    <div class="kpis">${[[db.users.length + 1240, 'Player profiles'], [totI.toLocaleString(), 'Interest sign-ups'], [db.hosts.length, 'Badged hosts'], [pending.length, 'Applications waiting']].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
    <h3 style="margin:26px 0 12px">Host pipeline</h3><div class="funnel">${[['Applied', 46], ['ID passed', 31], ['Call done', 22], ['Trial done', 12], ['Badged', db.hosts.length]].map(([l, n]) => `<div><b>${n}</b>${l}</div>`).join('')}</div>
    <h3 style="margin:26px 0 12px">Where players want hosts</h3>${interestBars()}`;
  if (atab === 'apps') body = `<h1 style="font-size:40px">Host applications</h1><p class="muted" style="margin-bottom:18px">Open one to run the checks. The badge unlocks only when every required check is ticked.</p>
    <table class="stack"><thead><tr><th>Applicant</th><th>Sport</th><th>Place</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${db.hostApps.map(a => `<tr class="click" data-app="${a.id}" tabindex="0"><td><div class="host-line"><img class="face" src="${a.photo}" alt="">${esc(a.name)}</div></td><td>${SPORT[a.sport].name}</td><td>${esc(a.city)}, ${a.country}</td><td>${a.submitted}</td><td><span class="status ${{ approved: 'ok', rejected: 'no', needs_info: 'no' }[a.status] || 'wait'}">${{ submitted: 'New', in_review: 'In review', needs_info: 'Needs info', approved: 'Badged', rejected: 'Declined' }[a.status]}</span></td></tr>`).join('')}</tbody></table>`;
  if (atab === 'requests') body = `<h1 style="font-size:40px">Requests</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Player</th><th>Experience</th><th>Date</th><th>Status</th></tr></thead><tbody>${db.requests.map(r => { const e = exp(r.expId), p = db.users.find(x => x.id === r.userId); return `<tr><td>${esc(p?.name || '')}</td><td>${esc(e.title)} · ${esc(host(e.hostId).name)}</td><td>${fmtDate(e.slots[r.slot][0])}</td><td><span class="status ${r.status === 'requested' ? 'wait' : r.status === 'declined' ? 'no' : 'ok'}">${r.status}</span></td></tr>`; }).join('')}</tbody></table>`;
  if (atab === 'players') body = `<h1 style="font-size:40px">Players</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Name</th><th>Sports and levels</th><th>Trips</th><th>Strava</th><th>Joined</th></tr></thead><tbody>${db.users.filter(u => u.role === 'player').map(u => `<tr><td>${esc(u.name)}<br><span class="tiny muted">${esc(u.home)}</span></td><td>${Object.entries(u.sports).map(([k, l]) => SPORT[k].name + ' ' + esc(l.split(' ·')[0])).join(', ')}</td><td>${u.trips.map(t => t.country + (t.month ? ' ' + t.month : '')).join(', ')}</td><td>${u.strava ? `<a class="strava-a" href="${esc(stravaHref(u.strava))}" target="_blank" rel="noopener noreferrer">${u.strava.verified ? 'Verified' : 'Linked'} ↗</a>` : '—'}</td><td>${u.joined}</td></tr>`).join('')}</tbody></table>`;
  if (atab === 'experiences') body = `<h1 style="font-size:40px">Experiences</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Experience</th><th>Host</th><th>Add-ons</th><th>Dates</th></tr></thead><tbody>${db.experiences.map(e => `<tr><td><a href="#exp-${e.id}">${esc(e.title)}</a></td><td>${esc(host(e.hostId).name)}</td><td>${e.addons.map(a => `${esc(a.id)} <span class="status ${a.licence === 'missing' ? 'no' : 'ok'}">${a.licence === 'missing' ? 'licence missing, hidden' : a.licence === 'verified' ? 'licence on file' : 'no licence needed'}</span>`).join('<br>')}</td><td>${e.slots.length}</td></tr>`).join('')}</tbody></table>`;
  if (atab === 'interest') body = `<h1 style="font-size:40px">Interest</h1><p class="muted" style="margin-bottom:18px">Decides where we recruit hosts next.</p>${interestBars()}<h3 style="margin:26px 0 12px">Waitlists</h3><div class="bars">${db.unlocks.map(x => `<div class="b"><span>${esc(x.city)}</span><div><i class="sun" style="width:${x.have / x.need * 100}%"></i></div><span>${x.have}/${x.need}</span></div>`).join('')}</div>`;
  return `<div class="admin"><aside><a class="logo" href="#home" style="padding:4px 10px 18px"><img src="brand/playcay-mark-light.svg" alt="" style="height:34px"><img class="word" src="brand/playcay-wordmark-light.svg" alt="Playcay" style="height:22px"></a>${tabs.map(([k, l, n]) => `<button type="button" data-tab="${k}" aria-current="${atab === k}">${l}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}<button type="button" data-reset style="margin-top:auto;opacity:.7">Reset demo data</button></aside><main>${body}</main></div>`;
}
function interestBars() {
  const max = Math.max(...Object.values(db.interests).flatMap(c => [c.VN, c.MX]));
  return `<div class="bars">${Object.entries(db.interests).flatMap(([k, c]) => [['VN', 'Vietnam'], ['MX', 'Mexico']].map(([cc, l]) => `<div class="b"><span>${SPORT[k].name} · ${cc}</span><div><i class="${cc === 'MX' ? 'sun' : ''}" style="width:${c[cc] / max * 100}%"></i></div><span>${c[cc]}</span></div>`)).join('')}</div>`;
}
const REQUIRED = [['id', 'ID check passed (partner result)'], ['refs', 'Two references called'], ['call', 'Video call done'], ['trial', 'Trial session done with the team'], ['firstaid', 'First-aid certificate seen']];
function appDrawer(id) {
  const a = db.hostApps.find(x => x.id === id);
  const need = REQUIRED.filter(([k]) => k !== 'firstaid' || a.sport !== 'pickleball');
  const ready = need.every(([k]) => a.checks[k]) && a.checks.licence !== false;
  openDrawer(`<div class="host-line"><img class="face" src="${a.photo}" alt="" style="width:64px;height:64px"><div><h2 style="font-size:30px">${esc(a.name)}</h2><span class="muted">${SPORT[a.sport].name} · ${esc(a.city)}, ${FLAG[a.country]} · applied ${a.submitted}</span></div></div>
    <p>${esc(a.story)}</p>
    <div class="panel" style="background:var(--cream)"><b>${esc(a.exp.title)}</b><span class="small muted">${a.exp.km ? a.exp.km + ' km · ' + a.exp.up + ' m up · ' : ''}${a.exp.max} players · $${a.exp.price} per person</span></div>
    <div class="checklist">${need.map(([k, l]) => `<label><input type="checkbox" data-chk="${k}" ${a.checks[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}
      ${a.checks.licence !== null ? `<label><input type="checkbox" data-chk="licence" ${a.checks.licence ? 'checked' : ''}><span>Meal or stay licence checked ${a.country === 'VN' ? '(hộ kinh doanh, security certificate)' : '(RFC, local permit)'}</span></label>` : ''}</div>
    ${a.note ? `<p class="small"><b>Note:</b> ${esc(a.note)}</p>` : ''}
    <div class="acts-row"><button class="btn sun" type="button" data-decide="approved" ${ready ? '' : 'disabled'}>Approve and give badge</button><button class="btn ghost" type="button" data-decide="needs_info">Ask for more</button><button class="link" type="button" data-decide="rejected">Decline</button></div>
    <p class="tiny muted">${ready ? 'All required checks done.' : 'The badge unlocks when every required check is ticked.'}</p>`);
  $('#drawer').dataset.app = id;
}

/* ---------- Brand guideline ---------- */
function brand() {
  const sw = [['Ink', '#0E0E0C', 'The arch, text, dark sections'], ['Sun', '#FFB800', 'The sole. Buttons and one highlight per screen; ink text on it (11:1)'], ['Bone', '#F4F2ED', 'Light page ground'], ['White', '#FFFFFF', 'Cards and inputs'], ['Gold', '#7A5600', 'Small text accents on bone (6.6:1)']];
  return `<div class="page"><div class="wrap">
    <p class="tagline" style="color:var(--clay)">BRAND GUIDELINE · V1</p><h1 style="font-size:clamp(44px,6vw,84px);max-width:12ch">Playcay, the doorway to new teammates.</h1>
    <p class="muted" style="max-width:38em;margin:18px 0 40px">The mark is a P drawn as a doorway, with a shoe sole stepping through it. Travel, play, belong.</p>
    <h2 style="font-size:32px;margin-bottom:16px">Logo</h2>
    <div class="logo-tiles"><div style="background:var(--cream)"><img src="brand/playcay-mark.svg" alt="Playcay mark on cream"></div><div style="background:var(--night)"><img src="brand/playcay-mark-light.svg" alt="Playcay mark on dark"></div><div style="background:var(--sun)"><img class="tile" src="brand/playcay-icon.svg" alt="Playcay app icon on sun"></div>
      <div style="background:var(--paper);grid-column:span 2"><img src="brand/playcay-wordmark.svg" alt="Playcay wordmark" style="max-height:80px"></div><div style="background:var(--ink)"><img src="brand/playcay-wordmark-light.svg" alt="Playcay wordmark on dark" style="max-height:60px"></div></div>
    <p class="small muted" style="margin:12px 0 44px">Clear space: the height of the sole on every side. Smallest size: 24 px for the mark, 80 px wide for the wordmark. On photos, use the light version over the darker part of the image. The colours never change: the doorway is ink or bone, the sole is always sun. So the logo never sits straight on sun; on sun, use the app icon tile.</p>
    <h2 style="font-size:32px;margin-bottom:16px">Colour</h2>
    <div class="swatches">${sw.map(([n, h, r]) => `<div class="sw"><div style="background:${h};${h === '#FFFFFF' || h === '#F4F2ED' ? 'box-shadow:inset 0 0 0 1px var(--line)' : ''}"></div><p><b>${n}</b>${h}<br><span class="muted">${r}</span></p></div>`).join('')}</div>
    <p class="small muted" style="margin:12px 0 44px">v2: the mark and wordmark are redrawn as vector SVG (one stroke weight, clean curves, any size), and the sole is brightened from mustard #DB9C02 to sun #FFB800 so the mark pops on dark and on photos; cream and rust are gone, light pages use a cool bone. Sun carries ink text only, never white.</p>
    <h2 style="font-size:32px;margin-bottom:16px">Type</h2>
    <div class="dodont" style="margin-bottom:44px"><div><p class="tiny muted">Display · Archivo 800, width 112–125</p><p style="font:800 58px/.9 var(--display);font-stretch:118%;text-transform:uppercase">Hike like a local.</p><p class="small muted" style="margin-top:10px">Wide and athletic, set tight. Uppercase for the biggest lines only.</p></div><div><p class="tiny muted">Text · Inter 400/600</p><p style="font-size:20px">Join a verified local on the trail, road or court they’d be on anyway.</p><p class="small muted" style="margin-top:10px">Everything else. Body 17 px, never below 13 px.</p></div></div>
    <h2 style="font-size:32px;margin-bottom:16px">Voice and photos</h2>
    <div class="dodont"><div><b>Do</b><ul class="small"><li>Real places and times: “Hoàn Kiếm at 5:30”, “Mã Pí Lèng”.</li><li>Units players use: DUPR, km, m up, 5K time.</li><li>People in motion, outdoors, morning light.</li><li>“Host”, “player”, “teammate”.</li></ul></div><div><b>Don’t</b><ul class="small"><li>“Tour”, “guide”, “package”, “bucket list”.</li><li>Stock smiles at a desk, staged high fives.</li><li>Yellow text, yellow on white, the mark stretched or recoloured.</li><li>Claims we can’t prove (“best”, “#1”).</li></ul></div></div>
  </div></div>${footer()}`;
}

/* ---------- Misc ---------- */
function gate(msg, to, label, team) {
  return `<div class="page"><div class="wrap empty" style="margin-top:40px"><img src="brand/playcay-mark.svg" alt="" style="width:72px"><h2 style="font-size:32px">${msg}</h2><p class="muted">${team ? 'Prototype: choose “Playcay team” in the bar at the bottom.' : 'It takes two minutes.'}</p><a class="btn sun" href="#${to}">${label}</a></div></div>`;
}
const notFound = () => gate('That page moved or never existed.', 'home', 'Go home');
function openDrawer(html) { const d = $('#drawer'); d.innerHTML = `<button class="link" type="button" data-close style="justify-self:end">Close</button>` + html; d.classList.add('on'); $('#scrim').classList.add('on'); d.querySelector('input,button:not([data-close])')?.focus(); }
function closeDrawer() { $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); }

/* ---------- Router ---------- */
function render() {
  const r = (location.hash || '#home').slice(1);
  const overHero = r === 'home' || r === 'become-host' || r.startsWith('exp-') || (r.startsWith('host-') && !['host-apply', 'host-dash'].includes(r));
  window.Motion?.unmount();
  bar.style.display = r === 'admin' ? 'none' : '';
  if (bar.classList.contains('open')) setMenu(false);
  renderBar(r); renderTrail(r); setOver(overHero && scrollY < 40);
  if (!r.startsWith('exp-')) pick = { slot: null, addons: [] };
  if (r !== 'me' && db.session.fresh) { delete db.session.fresh; save(); }
  view.innerHTML = r === 'home' ? home() : r === 'explore' ? explore() : r === 'unlock' ? unlock() : r.startsWith('exp-') ? expView(r.slice(4)) : r.startsWith('host-') && !['host-apply', 'host-dash'].includes(r) ? hostView(r.slice(5)) : r.startsWith('player-') ? playerView(r.slice(7)) : r === 'inbox' ? inboxView() : r.startsWith('chat-') ? chatView(r.slice(5)) : r === 'join' ? join() : r === 'me' ? meView() : r === 'become-host' ? becomeHost() : r === 'host-apply' ? apply() : r === 'host-dash' ? hostDash() : r === 'admin' ? admin() : r === 'brand' ? brand() : notFound();
  if (r === 'inbox' || r.startsWith('chat-')) renderBar(r); // reading marks things seen, so the count updates after the page
  if (r.startsWith('exp-')) { const s = $('#sum'); if (s) s.innerHTML = sumHtml(exp(r.slice(4))); const p = $('.route path.line'); if (p) p.style.setProperty('--len', Math.ceil(p.getTotalLength())); }
  document.body.classList.toggle('has-sticky', r.startsWith('exp-'));
  // instant: html has smooth scrolling, and a smooth jump to the top got cut short by the new page's scroll triggers
  if (render.last !== r) { scrollTo({ top: 0, behavior: 'instant' }); render.last = r; }
  const key = r === 'join' ? 'join' + draft.step : r === 'host-apply' ? 'app' + app.step + (app.sent || '') : r;
  // A re-render of the same page (filter, picked date) shows its content at once instead of fading it in again.
  if (key === render.key) $$('.rv').forEach(el => el.classList.add('in'));
  render.key = key;
  renderDemo(); startHero(); reveal();
  window.Motion ? Motion.mount(r, key) : document.getElementById('intro')?.remove();
}
function reveal() {
  const io = reveal.io ||= new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .01 });
  $$('.rv:not(.in)').forEach(el => io.observe(el));
}
// A fast fling can jump clean over a block, so the observer never sees it: anything already above the fold shows.
let revealRaf = 0;
addEventListener('scroll', () => { revealRaf ||= requestAnimationFrame(() => { revealRaf = 0; $$('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) { el.classList.add('in'); reveal.io?.unobserve(el); } }); }); }, { passive: true });
addEventListener('hashchange', () => window.Motion ? Motion.wipe(render) : render());
addEventListener('scroll', walk, { passive: true });
function walk() {
  const w = $('#walk'), max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, scrollY / max) : 0;
  w.classList.toggle('on', scrollY > 40); w.firstElementChild.style.width = p * 100 + '%'; w.lastElementChild.style.left = `calc(${p * 100}% + ${p < .03 ? 11 : 0}px)`;
}
addEventListener('scroll', () => { const r = (location.hash || '#home').slice(1); if (r === 'home' || r === 'become-host' || r.startsWith('exp-') || (r.startsWith('host-') && !['host-apply', 'host-dash'].includes(r))) setOver(scrollY < Math.min(innerHeight * .7, 500)); }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') { closeDrawer(); if (bar.classList.contains('open')) $('.menu-btn', bar)?.click(); } });

document.addEventListener('click', e => {
  if (!e.target.closest('#demo')) $('#demo')?.classList.remove('open');
  const t = e.target.closest('button, a, tr[data-app], label'); if (!t) return;
  const d = t.dataset, r = (location.hash || '#home').slice(1);
  if (t.matches('.menu-btn')) { setMenu(!bar.classList.contains('open')); return; }
  if (t.closest('#trail a') && bar.classList.contains('open')) setMenu(false);
  if (t.matches('a[href^="#"]') && t.getAttribute('href') === '#' + r) scrollTo({ top: 0, behavior: 'instant' }); // a link to this page goes back to its top
  if (t.closest('#demo') && matchMedia('(max-width: 700px)').matches && !$('#demo').classList.contains('open')) { $('#demo').classList.add('open'); return; }
  if (t.matches('.demo-k')) { $('#demo').classList.toggle('open'); return; }
  if (d.role) { $('#demo').classList.remove('open'); return setRole(d.role); }
  if (d.country) { filt.country = d.country; }
  if (t.matches('.sport[data-sport]') && !me()) { draft.sports = [d.sport]; draft.step = 0; keepDraft(); }
  if (d.f) { filt[d.f] = d.v; return render(); }
  if (t.matches('[data-clear]')) { Object.assign(filt, { sport: 'all', country: 'all', month: 'all' }); return render(); }
  if (d.want) { const u = me(); if (!u) { toast('Make your profile first, then add your name.'); location.hash = 'join'; return; } (u.unlocks ||= []).push(d.want); save(); toast('You’re on the list. We email you when it opens.'); return render(); }
  if (d.share || t.matches('[data-invite]')) { navigator.clipboard?.writeText('https://playcay.co/join?ref=' + (db.session.me || 'demo')).catch(() => {}); return toast(d.share ? 'Link copied. Each friend who joins with it moves this place one closer, and you both get first pick of dates.' : 'Invite link copied: playcay.co/join?ref=…'); }
  // experience booking
  if (d.slot != null && t.matches('.slot')) { pick.slot = +d.slot; return render(); }
  if (t.id === 'reqBtn') {
    const u = me(), id = r.slice(4); if (!u) { toast('Two minutes and you can request this date.'); location.hash = 'join'; return; }
    db.requests.push({ id: 'rq' + Date.now().toString(36), expId: id, slot: pick.slot, userId: u.id, addons: pick.addons, status: 'requested', created: new Date().toISOString().slice(0, 10) });
    save(); confetti(); toast(`Request sent to ${host(exp(id).hostId).name}. Most hosts answer within a day.`); return render();
  }
  if (t.matches('[data-scroll]')) { e.preventDefault(); $('#book')?.scrollIntoView({ behavior: 'smooth' }); return; }
  // join wizard
  if (d.pick) { draft.sports = draft.sports.includes(d.pick) ? draft.sports.filter(x => x !== d.pick) : [...draft.sports, d.pick]; keepDraft(); return render(); }
  if (d.lvl) { draft.levels[d.lvl] = d.v; keepDraft(); return render(); }
  if (d.ctry) { draft.countries = draft.countries.includes(d.ctry) ? draft.countries.filter(x => x !== d.ctry) : [...draft.countries, d.ctry]; keepDraft(); return render(); }
  if (d.sverify) {
    const owner = d.sverify === 'host' ? host(me().hostId) : me();
    toast('Prototype: Strava’s sign-in opens here. You tap Authorize, we read your athlete ID and match it to your link.');
    setTimeout(() => { owner.strava.verified = true; owner.strava.connected = true; save(); render(); toast('Strava verified. The badge now shows on your profile.'); }, 1400);
    return;
  }
  if (t.matches('[data-oauth]')) return toast('Prototype: Strava’s sign-in page opens here. We ask for read access to activities only.');
  if (t.matches('[data-back]')) { if (r === 'join') { draft.step--; keepDraft(); } else { app.step--; keepApp(); } return render(); }
  // host application
  if (d.asport) { app.sport = d.asport; keepApp(); return render(); }
  if (d.day) { app.days = app.days.includes(d.day) ? app.days.filter(x => x !== d.day) : [...app.days, d.day]; keepApp(); return render(); }
  if (t.matches('[data-newapp]')) { app = { ...app, sent: null, step: 0 }; keepApp(); return render(); }
  // host dashboard
  if (t.matches('[data-addslot]')) return slotDrawer();
  if (t.matches('[data-editprofile]')) return editDrawer();
  if (d.stamp) return stampDrawer(d.stamp);
  if (d.dm) { const o = db.users.find(x => x.id === d.dm); if (!o || !playedWith(me()).includes(o)) return toast('You can message people after you play a session together.'); return openThread('dm', [o.id]); }
  if (d.crew) { const o = db.users.find(x => x.id === d.crew); return openThread('crew', [o.id], { name: `${me().name.split(' ')[0]} & ${o.name.split(' ')[0]}`, msgs: [{ from: 'sys', text: 'Crew started. Invite up to 8 friends, pick a date, and everyone books their own seat.', at: new Date().toISOString() }] }); }
  if (d.crewinvite) { const t2 = db.threads.find(x => x.id === d.crewinvite); if (t2.members.length >= 8) return toast('A crew holds 8 players. Start another for a bigger group.'); navigator.clipboard?.writeText('https://playcay.co/crew/' + t2.id).catch(() => {}); return toast('Crew link copied. Friends who join with it land in this chat.'); }
  if (d.report) return toast('Thanks. The Playcay team reviews this within 24 hours and can read this chat to check.');
  if (d.block) { const t2 = db.threads.find(x => x.id === d.block), mid = myId(me()); t2.blocked = t2.blocked?.includes(mid) ? t2.blocked.filter(x => x !== mid) : [...(t2.blocked || []), mid]; save(); render(); return toast(t2.blocked.includes(mid) ? 'Blocked. They can’t message you here. Tap again to undo.' : 'Unblocked.'); }
  if (t.matches('[data-export]')) { const u = me(), mine = { profile: u, requests: db.requests.filter(r => r.userId === u.id), chats: myThreads(u).map(x => ({ kind: x.kind, msgs: x.msgs.filter(m => m.from === myId(u)) })) };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(mine, null, 2)], { type: 'application/json' })); a.download = 'playcay-my-data.json'; a.click(); return toast('Your data is downloading as a JSON file.'); }
  if (t.matches('[data-delacct]')) { if (!confirm('Delete your Playcay account? Your profile, trips and requests go now and can’t be restored. Reviews you wrote stay, without your name.')) return;
    const id = me().id; db.users = db.users.filter(x => x.id !== id); db.requests = db.requests.filter(r => r.userId !== id); db.threads = (db.threads || []).map(x => ({ ...x, members: x.members.filter(m => m !== id) }));
    db.session = { as: 'visitor', me: null }; save(); closeDrawer(); location.hash = 'home'; render(); return toast('Account deleted.'); }
  if (d.rq) {
    const q = db.requests.find(x => x.id === d.rq); q.status = d.to;
    const e2 = exp(q.expId);
    if (d.to === 'confirmed') { e2.slots[q.slot][3]++; joinBookingChat(q); }
    if (d.to === 'done') { const p = db.users.find(x => x.id === q.userId); (p.stamps ||= []).push([e2.sport, e2.city]); (p.checked ||= {})[e2.sport] = true; (p.history ||= []).unshift({ exp: e2.id, date: e2.slots[q.slot][0], host: e2.hostId, note: 'Played the full session at the group’s pace. Welcome back any time.' }); }
    save(); toast({ confirmed: 'Confirmed. A chat for this date is open in your inbox.', declined: 'We asked the player to pick another date.', done: 'Stamped. The player’s level now shows “checked by host”.' }[d.to]); return render();
  }
  // admin
  if (d.tab) { atab = d.tab; return render(); }
  if (t.matches('[data-reset]')) { resetDb(); db.session = { as: 'admin' }; save(); toast('Demo data reset.'); return render(); }
  if (t.matches('tr[data-app]')) return appDrawer(d.app);
  if (d.decide) {
    const a = db.hostApps.find(x => x.id === $('#drawer').dataset.app); a.status = d.decide;
    if (d.decide === 'needs_info') a.note ||= 'Please send your first-aid certificate.';
    if (d.decide === 'approved' && !db.hosts.find(h => h.id === a.id)) {
      db.hosts.push({ id: a.id, name: a.name, photo: a.photo, city: a.city, country: a.country, sports: [a.sport], langs: a.langs || 'English', since: 'Dec 2026', sessions: 0, rating: '—', bio: a.story });
      db.experiences.push({ id: a.id + '-1', hostId: a.id, sport: a.sport, country: a.country, city: a.city, img: SPORT[a.sport].img, title: a.exp.title, local: a.exp.local || a.story, level: '—', km: a.exp.km || null, up: a.exp.up ?? null, hours: 3, max: +a.exp.max || 6, price: +a.exp.price || 25, route: null, slots: [['2027-02-01', '07:00', +a.exp.max || 6, 0]], addons: [] });
    }
    save(); closeDrawer(); toast({ approved: `${a.name} is a Playcay host. Badge and first date are live.`, needs_info: `We asked ${a.name} for more.`, rejected: `${a.name} was declined with a kind note.` }[d.decide]); return render();
  }
  if (t.matches('[data-close]') ) return closeDrawer();
});
$('#scrim').onclick = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-app]')) appDrawer(e.target.dataset.app); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fm') { filt.month = t.value; return render(); }
  if (t.dataset.addon) { const id = t.dataset.addon; pick.addons = t.checked ? [...pick.addons, id] : pick.addons.filter(x => x !== id); const r = location.hash.slice(5); $('#sum').innerHTML = sumHtml(exp(r)); return; }
  if (t.id === 'jm') { draft.month = t.value; keepDraft(); return; }
  if (t.dataset.chk) { const a = db.hostApps.find(x => x.id === $('#drawer').dataset.app); a.checks[t.dataset.chk] = t.checked; if (a.status === 'submitted') a.status = 'in_review'; save(); appDrawer(a.id); render(); return; }
  if (t.dataset.ab) { app[t.dataset.ab] = t.checked; keepApp(); return render(); }
  if (t.dataset.lic != null) { app.licence = t.files[0]?.name || ''; keepApp(); return render(); }
  if (t.dataset.a === 'country') { app.country = t.value; keepApp(); return; }
});
document.addEventListener('input', e => {
  const t = e.target;
  const map = { js: 'strava', jn: 'name', je: 'email', jh: 'home' };
  if (map[t.id]) { draft[map[t.id]] = t.value; keepDraft(); const btn = $('#joinForm button[type=submit]'); const ok = draft.step === 3 ? !draft.strava || !!stravaId(draft.strava) : /\S+@\S+\.\S+/.test(draft.email) && draft.name.trim().length > 1; btn.disabled = !ok; if (draft.step === 3) btn.textContent = draft.strava ? 'Continue' : 'Skip for now'; return; }
  if (t.dataset.a) { app[t.dataset.a] = t.value; keepApp(); const st = app.step; const ok = [app.name.trim() && app.city.trim(), app.sport && app.story.trim(), app.title.trim() && app.price, true, app.agree][st]; $('#appForm button[type=submit]').disabled = !ok; }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'editForm') { e.preventDefault(); return saveProfile(e.target); }
  if (e.target.id === 'chatForm') {
    e.preventDefault(); const u = me(), t2 = db.threads.find(x => x.id === e.target.dataset.t), [text, hid] = mask($('#cm').value.trim()); if (!text) return;
    t2.msgs.push({ from: myId(u), text, at: new Date().toISOString() }); save(); render(); $('.msgs')?.lastElementChild?.scrollIntoView({ block: 'end' });
    if (hid) toast('We hid a phone number, email or link. Keep plans and payment in Playcay so you’re covered.'); return;
  }
  if (e.target.dataset.sform) {
    e.preventDefault(); const who = e.target.dataset.sform, v = $('input', e.target).value.trim(), sid = stravaId(v);
    if (!sid) return toast('That is not a Strava profile link. In the Strava app: Profile, Share, Copy link.');
    const owner = who === 'host' ? host(me().hostId) : me();
    owner.strava = { url: v, athleteId: sid, connected: false, verified: false }; save(); toast('Strava linked. Verify it so people can trust it is yours.'); return render();
  }
  e.preventDefault();
  if (e.target.id === 'joinForm') {
    if (draft.step === 3 && draft.strava && !stravaId(draft.strava)) return;
    if (draft.step < 4) { draft.step++; keepDraft(); return render(); }
    return finishJoin();
  }
  if (e.target.id === 'appForm') {
    if (app.step < 4) { app.step++; keepApp(); return render(); }
    const id = 'ha' + Date.now().toString(36);
    db.hostApps.unshift({ id, name: app.name.trim(), city: app.city.trim(), country: app.country, sport: app.sport, photo: 'img/p-an.jpg', langs: app.langs, submitted: new Date().toISOString().slice(0, 10), status: 'submitted', story: app.story.trim(), exp: { title: app.title.trim(), local: app.local.trim(), km: +app.km || null, up: +app.up || null, max: +app.max || 6, price: +app.price },
      checks: { id: false, refs: false, call: false, trial: false, firstaid: app.firstaid, licence: app.meal || app.stay ? false : null } });
    app.sent = id; save(); keepApp(); confetti(); return render();
  }
  if (e.target.id === 'slotForm') {
    const ex = exp($('#s-e').value); ex.slots.push([$('#s-d').value, $('#s-t').value, +$('#s-c').value, 0]); ex.slots.sort((a, b) => a[0].localeCompare(b[0]));
    const fits = db.users.filter(p => p.sports[ex.sport] && p.trips.some(t => t.country === ex.country && t.month === $('#s-d').value.slice(0, 7)));
    fits.forEach(p => (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36) + p.id, user: p.id, text: `${host(ex.hostId).name} opened ${fmtDate($('#s-d').value)} on ${ex.title}. It matches your trip.`, href: '#exp-' + ex.id, at: new Date().toISOString().slice(0, 10), read: false }));
    save(); closeDrawer(); toast(fits.length ? `Date published. ${fits.length} ${fits.length === 1 ? 'player' : 'players'} with a matching trip got an alert.` : 'Date published. Players get an alert when it matches their trip.'); return render();
  }
});

/* ---------- Inbox: updates and chats ---------- */
const myId = u => u.hostId ? 'h:' + u.hostId : u.id;
const isMember = (t, u) => t.members.includes(u.id) || (!!u.hostId && t.hostId === u.hostId);
const person = id => id.startsWith('h:') ? host(id.slice(2)) : db.users.find(x => x.id === id);
const face = (pp, cls = '') => pp?.photo ? `<img class="cf ${cls}" src="${pp.photo}" alt="">` : `<span class="cf ${cls}">${esc(initials(pp?.name || '?'))}</span>`;
const fmtAt = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const myThreads = u => (db.threads ||= []).filter(t => isMember(t, u));
const myAlerts = u => (db.alerts ||= []).filter(a => a.user === u.id);
const unseen = (t, u) => t.msgs.length - ((t.seen || {})[myId(u)] || 0);
const unreadCount = u => myAlerts(u).filter(a => !a.read).length + myThreads(u).filter(t => unseen(t, u) > 0).length;
// People you played with: same experience, same date. Only they can message you directly.
const playedWith = u => db.users.filter(o => o.id !== u.id && (o.history || []).some(x => (u.history || []).some(y => y.exp === x.exp && y.date === x.date)));
const bookingEnd = t => { const d = new Date(exp(t.expId).slots[t.slot][0] + 'T12:00'); d.setDate(d.getDate() + 7); return d; };
function threadTitle(t, u) {
  if (t.kind === 'booking') { const e = exp(t.expId); return [e.title, `Session chat · ${fmtDate(e.slots[t.slot][0])}`]; }
  const others = t.members.filter(m => m !== u.id).map(m => person(m)?.name.split(' ')[0]);
  return t.kind === 'crew' ? [t.name, `Crew · ${t.members.length} players`] : [others.join(', '), 'Played together'];
}
// Contacts and links stay hidden so plans and payment stay inside Playcay, where both sides are protected.
function mask(text) {
  let hid = false;
  const out = text.replace(/https?:\/\/\S+|\b[\w.-]+\.(com|co|me|link|ly|io|vn|mx)(\/\S*)?|[\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d\s().-]{7,}\d/gi, () => { hid = true; return '[hidden by Playcay]'; });
  return [out, hid];
}
function threadList(u, empty) {
  const ts = myThreads(u).sort((a, b) => (b.msgs.at(-1)?.at || '').localeCompare(a.msgs.at(-1)?.at || ''));
  if (!ts.length) return `<p class="muted small">${empty}</p>`;
  return ts.map(t => { const [title, sub] = threadTitle(t, u), last = t.msgs.at(-1), n = unseen(t, u);
    return `<a class="thr ${n > 0 ? 'new' : ''}" href="#chat-${t.id}">${t.kind === 'booking' ? `<img class="cf" src="${exp(t.expId).img}" alt="">` : face(person(t.members.find(m => m !== u.id) || u.id))}
      <span><b>${esc(title)}</b><span class="tiny muted">${esc(sub)}</span><span class="small">${last ? esc((last.from === myId(u) ? 'You: ' : '') + last.text) : 'No messages yet'}</span></span>${n > 0 ? `<i class="dot" aria-label="${n} new">${n}</i>` : ''}</a>`; }).join('');
}
function inboxView() {
  const u = me(); if (!u) return gate('Make your profile to get updates and chats.', 'join', 'Create your profile');
  const al = myAlerts(u).sort((a, b) => b.at.localeCompare(a.at));
  const html = `<div class="page"><div class="wrap" style="max-width:860px">
    <div class="page-head"><div><h1 style="font-size:clamp(40px,5vw,64px)">Inbox</h1><p class="muted">Dates that match your trips, places getting closer, and your chats.</p></div></div>
    <div class="panel"><h3>Updates</h3>${al.length ? al.map(a => `<a class="alert ${a.read ? '' : 'new'}" href="${a.href}"><i aria-hidden="true"></i><span>${esc(a.text)}<span class="tiny muted">${fmtDate(a.at)}</span></span></a>`).join('')
      : `<p class="muted small">Save a trip on your profile and we tell you the moment a host opens a date in your sport and month.</p><a class="link small" href="#me">Add a trip</a>`}</div>
    <div class="panel" style="margin-top:22px"><h3>Chats</h3>${threadList(u, u.hostId ? 'When you confirm a player, a chat for that date opens here.' : 'A chat opens when a host confirms your date. People you played with can message you too.')}</div>
  </div></div>${footer()}`;
  al.forEach(a => a.read = true); save();
  return html;
}
function chatView(id) {
  const u = me(), t = (db.threads || []).find(x => x.id === id);
  if (!u) return gate('Make your profile to chat.', 'join', 'Create your profile');
  if (!t || !isMember(t, u)) return gate('This chat is only for the people in it.', 'inbox', 'Back to inbox');
  (t.seen ||= {})[myId(u)] = t.msgs.length; save();
  const [title, sub] = threadTitle(t, u), closed = t.kind === 'booking' && bookingEnd(t) < new Date(), blocked = t.blocked?.includes(myId(u));
  const note = t.kind === 'booking' ? `For this session only. Closes ${bookingEnd(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, 7 days after you play. Phone numbers, emails and links stay hidden: pay only through Playcay, where your money is protected.`
    : t.kind === 'crew' ? 'Your crew. Pick a date together, everyone books their own seat.' : 'You can message each other because you played a session together.';
  return `<div class="page"><div class="wrap chat">
    <a class="link small" href="#inbox">← Inbox</a>
    <header class="chat-h"><div class="faces">${t.kind === 'booking' ? face(host(t.hostId)) : ''}${t.members.map(m => face(person(m))).join('')}</div>
      <div><h1>${esc(title)}</h1><span class="small muted">${esc(sub)}</span></div>
      <div class="acts-row">${t.kind === 'crew' ? `<button class="btn sm sun" type="button" data-crewinvite="${t.id}">Invite</button><a class="btn sm line" href="#explore">Pick a date</a>` : ''}${t.kind === 'booking' ? `<a class="btn sm line" href="#exp-${t.expId}">Session</a>` : ''}</div></header>
    <p class="chat-note tiny">${note} <span class="chat-safe"><button class="link tiny" type="button" data-report="${t.id}">Report</button>${t.kind !== 'booking' ? `<button class="link tiny" type="button" data-block="${t.id}">${blocked ? 'Unblock' : 'Block'}</button>` : ''}</span></p>
    <div class="msgs">${t.msgs.map(m => m.from === 'sys' ? `<p class="sys tiny">${esc(m.text)}</p>` : `<div class="msg ${m.from === myId(u) ? 'mine' : ''}">${m.from === myId(u) ? '' : face(person(m.from))}<div><span class="tiny muted">${esc(person(m.from)?.name.split(' ')[0] || '')} · ${fmtAt(m.at)}</span><p>${esc(m.text)}</p></div></div>`).join('')}</div>
    ${closed || blocked ? `<p class="muted small chat-off">${blocked ? 'You blocked this chat. Nobody here can message you.' : 'This session chat has closed. Message people you played with from your profile.'}</p>`
      : `<form class="composer" id="chatForm" data-t="${t.id}"><label class="sr" for="cm">Message</label><input id="cm" autocomplete="off" placeholder="Write a message" required maxlength="600"><button class="btn sun" type="submit">Send</button></form>`}
  </div></div>`;
}
function openThread(kind, others, extra = {}) {
  const u = me(), all = [u.id, ...others];
  // Same people, same kind: reopen it instead of starting a second one.
  let t = (db.threads ||= []).find(x => x.kind === kind && x.members.length === all.length && all.every(m => x.members.includes(m)));
  if (!t) { t = { id: 't' + Date.now().toString(36), kind, members: all, msgs: [], ...extra }; db.threads.push(t); save(); }
  location.hash = 'chat-' + t.id;
}
// A host confirmed a player: the session's chat opens, or the player joins it.
function joinBookingChat(q) {
  const e = exp(q.expId), p = db.users.find(x => x.id === q.userId);
  let t = (db.threads ||= []).find(x => x.kind === 'booking' && x.expId === q.expId && x.slot === q.slot);
  if (!t) { t = { id: 't' + Date.now().toString(36), kind: 'booking', expId: q.expId, slot: q.slot, hostId: e.hostId, members: [], msgs: [] }; db.threads.push(t); }
  if (!t.members.includes(p.id)) { t.members.push(p.id); t.msgs.push({ from: 'sys', text: `${host(e.hostId).name} confirmed ${p.name.split(' ')[0]} for ${fmtDate(e.slots[q.slot][0])}.`, at: new Date().toISOString() }); }
}

/* ---------- Edit profile ---------- */
function editDrawer() {
  const u = me();
  openDrawer(`<h2 style="font-size:32px">Edit profile</h2>
    <form id="editForm" style="display:grid;gap:18px">
      <div class="field"><label for="ep-ph">Photo</label><input id="ep-ph" type="file" accept="image/*">${u.photo ? `<label class="tiny"><input type="checkbox" id="ep-rmph"> Remove my photo</label>` : '<span class="hint">Hosts confirm players with a photo first.</span>'}</div>
      <div class="two"><div class="field"><label for="ep-n">Name</label><input id="ep-n" required maxlength="60" value="${esc(u.name)}"></div><div class="field"><label for="ep-h">Home city</label><input id="ep-h" maxlength="60" value="${esc(u.home || '')}"></div></div>
      <fieldset class="field"><legend class="lab">Sports and levels</legend>${Object.entries(SPORT).map(([k, sp]) => `<div class="row"><label for="ep-s-${k}">${sp.name}${u.checked?.[k] ? ' <span class="lvl-tag ok">Checked by host</span>' : ''}</label><select id="ep-s-${k}" data-sp="${k}"><option value="">I don’t play</option>${sp.scale.map(l => `<option ${u.sports[k] === l || u.sports[k]?.startsWith(l + ' ') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`).join('')}
        <span class="hint">Change a level a host checked and it shows as self-declared until your next session.</span></fieldset>
      <fieldset class="field"><legend class="lab">Trips</legend>${u.trips.map((t, i) => `<label class="row"><span>${FLAG[t.country]} · ${t.month ? new Date(t.month + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Dates open'}</span><span class="tiny"><input type="checkbox" data-rmtrip="${i}"> Remove</span></label>`).join('')}
        <div class="two"><select id="ep-tc" aria-label="Country"><option value="">Add a trip…</option>${Object.entries(FLAG).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select><input id="ep-tm" type="month" min="2027-01" aria-label="Month"></div>
        <span class="hint">We alert you when a host opens a date in your sport and month.</span></fieldset>
      ${u.strava ? `<label class="tiny"><input type="checkbox" id="ep-rmst"> Unlink my Strava</label>` : ''}
      <div class="locked small"><b>Kept as played</b><span class="muted">Your sessions, hosts’ notes and passport stamps can’t be edited, so hosts can trust them. Something wrong?</span><button class="link small" type="button" data-report="profile">Report it</button></div>
      <div class="acts-row"><button class="btn sun" type="submit">Save</button><button class="btn ghost" type="button" data-close>Cancel</button></div>
      <div class="danger small"><button class="link small" type="button" data-export>Download my data</button><button class="link small" type="button" data-delacct>Delete my account</button></div>
    </form>`);
}
function shrinkPhoto(file) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onerror = no; r.onload = () => { const im = new Image(); im.onerror = no; im.onload = () => {
    const c = document.createElement('canvas'), k = 320 / Math.max(im.width, im.height, 320); c.width = im.width * k; c.height = im.height * k;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82)); }; im.src = r.result; }; r.readAsDataURL(file); });
}
async function saveProfile(f) {
  const u = me(), file = $('#ep-ph', f).files[0];
  if (file) { try { u.photo = await shrinkPhoto(file); } catch { return toast('That photo didn’t open. Try a JPG or PNG.'); } }
  else if ($('#ep-rmph', f)?.checked) u.photo = null;
  u.name = $('#ep-n', f).value.trim() || u.name; u.home = $('#ep-h', f).value.trim();
  let relevel = false; const sports = {};
  $$('[data-sp]', f).forEach(sel => { const k = sel.dataset.sp, v = sel.value; if (!v) return;
    sports[k] = u.sports[k]?.startsWith(v) ? u.sports[k] : v;
    if (u.checked?.[k] && !u.sports[k]?.startsWith(v)) { u.checked[k] = false; relevel = true; } });
  if (!Object.keys(sports).length) return toast('Keep at least one sport, so hosts can match you.');
  u.sports = sports;
  const rm = $$('[data-rmtrip]', f).filter(x => x.checked).map(x => +x.dataset.rmtrip);
  u.trips = u.trips.filter((_, i) => !rm.includes(i));
  if ($('#ep-tc', f).value) u.trips.push({ country: $('#ep-tc', f).value, month: $('#ep-tm', f).value || null });
  if ($('#ep-rmst', f)?.checked) u.strava = null;
  save(); closeDrawer(); render(); toast(relevel ? 'Saved. Your changed level shows as self-declared until a host checks it.' : 'Saved. Hosts see the new profile on your next request.');
}
function stampDrawer(place) {
  const u = me(), hist = (u.history || []).filter(x => exp(x.exp)?.city === place), st = (u.stamps || []).filter(x => x[1] === place);
  openDrawer(`<p class="hp-where">Passport stamp</p><h2 style="font-size:36px">${esc(place)}</h2>
    <p class="muted small">${st.map(x => SPORT[x[0]].name).join(' · ')} · stamped by the host when you played</p>
    <div class="panel">${historyList(hist, 'Stamped before session notes existed.')}</div>
    ${hist[0] ? `<a class="btn sun" href="#exp-${hist[0].exp}">Play it again</a>` : ''}`);
}

if (!location.hash) history.replaceState(null, '', '#home');
render();
}
