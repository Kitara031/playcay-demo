{
// Playcay prototype: one page, hash routes, a browser-local "database" seeded from data.js.
// shortcut: localStorage stands in for Supabase (docs/BACKEND.md); the real build swaps db.get/save for API calls.
const KEY = 'playcay.v21'; // v17: seed invites (Linh invites Emma) and Sofia, who follows Emma back; old demo data starts fresh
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
const FLAG = { US: 'United States', VN: 'Vietnam', MX: 'Mexico' };
const host = id => db.hosts.find(h => h.id === id);
const exp = id => db.experiences.find(e => e.id === id);
const me = () => db.users.find(u => u.id === db.session.me);
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const money = n => n ? '$' + n : 'Free';
// Player service fee (card), shown on its own line, never baked into the host's price (docs/ECONOMICS.md v4).
const FEE = 0.12, FEE_MIN = 1.5, FEE_MAX = 20;
const svcFee = p => p ? Math.min(FEE_MAX, Math.max(FEE_MIN, Math.round(p * FEE * 100) / 100)) : 0;
const usd = n => '$' + n.toFixed(2);
// Withheld from the host and paid for them (ECONOMICS v4 §4; MX assumes an RFC is on file).
// US hosts: nothing withheld with a W-9 on file; the payment provider sends a 1099-K (ECONOMICS §4, D031).
const TAX_WH = { VN: [0.07, 'VAT 5%, PIT 2%'], MX: [0.105, 'ISR 2.5%, IVA 8%'], US: [0, 'none with a W-9'] };
const ADDON_RATE = 0.15, MIN_PRICE = 10;
const initials = n => n.split(' ').map(w => w[0]).join('').slice(0, 2);

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'confetti';
  c.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#eaaf06', '#23221e', '#9b5430', '#fffaf3'][i % 4]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random()}s"></i>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 3200);
}

/* ---------- Header, demo switcher ---------- */
const ROLES = [['visitor', 'Visitor'], ['emma', 'Player'], ...(window.EXTRA_ROLES || []), ['minh', 'Playpal'], ['admin', 'Playcay team']];
function setRole(as) {
  db.session = { as, me: as === 'minh' ? 'minh-user' : db.users.some(u => u.id === as) ? as : db.session.me && as === 'visitor' ? null : null };
  if (as === 'minh' && !db.users.find(u => u.id === 'minh-user')) db.users.push({ id: 'minh-user', name: 'Minh', email: 'minh@example.com', home: 'Sa Pa, VN', photo: 'img/p-minh.jpg', role: 'host', hostId: 'minh', joined: '2026-03-01', sports: { hiking: 'H3 · 18 km+, 1,200 m up', cycling: 'C3 · 100 km, 1,500 m up' }, strava: null, trips: [], stamps: [] });
  save();
  location.hash = as === 'admin' ? 'admin' : as === 'minh' ? 'playpal-dash' : as === 'emma' ? 'me' : 'home';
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
    <nav id="nav">${link('explore', 'Experiences')}${link('unlock', 'Coming next')}${u?.role === 'host' ? link('playpal-dash', 'Your dashboard') : link('become-playpal', 'Become a Playpal')}</nav>
    <div class="acts">
      ${u ? `<a class="inbox-btn" href="#inbox" aria-label="Inbox${unreadCount(u) ? ', ' + unreadCount(u) + ' new' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 6h16v12H4z M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${unreadCount(u) ? `<i>${unreadCount(u)}</i>` : ''}</a>` : ''}
      ${u ? `<a class="avatar" href="#me" aria-label="Your journey">${u.photo ? `<img class="avatar" src="${u.photo}" alt="">` : esc(initials(u.name))}</a>`
          : location.hash === '#join' ? '' : `<a class="btn sm hide-m" href="#join">Create your profile</a>`}
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="trail" aria-label="Open menu"><span></span><span></span></button>
    </div>`;
}
// The menu is a route: each page is a stop, the sole marks where you are.
function renderTrail(route) {
  const u = me(), open = db.experiences.reduce((n, e) => n + e.slots.filter(x => x[3] < x[2]).length, 0);
  const stops = [
    ['home', 'Start', 'Travel, play, belong', 'img/menu-forest.jpg'],
    ['explore', 'Experiences', `${open} dates open with local Playpals`, 'img/gal-mist.jpg'],
    ['unlock', 'Coming next', 'Places that open when enough of you want them', 'img/menu-lake.jpg'],
    ...(u?.role === 'host' ? [] : [['become-playpal', 'Become a Playpal', 'Your weekend route, someone’s best day', 'img/menu-guide.jpg']]),
    ...(u?.role === 'host' ? [['playpal-dash', 'Your dashboard', 'Requests, dates and payouts', 'img/menu-road.jpg']] : []),
    u ? ['me', 'Your journey', 'Trips, stamps and your level', 'img/menu-point.jpg'] : ['join', 'Create your profile', 'Two minutes, four sports', 'img/menu-point.jpg']];
  const here = Math.max(0, stops.findIndex(x => x[0] === route));
  $('#trail').innerHTML = `
    <figure class="tr-photo">${stops.map((x, i) => `<img src="${x[3]}" alt="" class="${i === here ? 'on' : ''}" loading="lazy">`).join('')}<figcaption>${stops[here][2]}</figcaption></figure>
    <nav class="tr-route" aria-label="Pages"><svg class="line" preserveAspectRatio="none" viewBox="0 0 20 100" aria-hidden="true"><path d="M10 0V100" vector-effect="non-scaling-stroke"/></svg><img class="tr-sole" src="brand/playcay-sole.svg" alt="">
      <ol>${stops.map((x, i) => `<li class="${i === here ? 'here' : ''}"><a href="#${x[0]}" data-stop="${i}" ${i === here ? 'aria-current="page"' : ''}><span class="km">KM ${(i * 1.4).toFixed(1)}</span><b>${x[1]}</b><small>${x[2]}</small></a></li>`).join('')}</ol></nav>
    <div class="tr-foot"><span class="tag">TRAVEL · PLAY · BELONG</span><span>The US, Vietnam and Mexico first · playcay.co</span></div>`;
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
// The mark alone; a tap or hover opens it to say what it means.
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const badge = (light) => `<span class="badge${light ? ' light' : ''}" role="button" tabindex="0" aria-expanded="false" aria-label="Playpal: ID, references and a trial session checked" data-badge><img src="brand/playcay-mark${light ? '-light' : ''}.svg" alt=""><span class="bl">Playpal</span></span>`;
function expCard(e) {
  const h = host(e.hostId), left = e.slots.reduce((n, s) => n + (s[2] - s[3] > 0 ? 1 : 0), 0);
  return `<a class="card rv" href="#exp-${e.id}">
    <div class="ph"><img src="${e.img}" alt="${esc(e.title)}" loading="lazy">${heart(e)}<div class="chips"><span class="chip">${SPORT[e.sport].name}</span><span class="chip sun">${esc(e.level)}</span></div></div>
    <div class="hhead sm">${hostHead(h, [esc(e.city), FLAG[e.country]])}</div>
    <h3>${esc(e.title)}</h3>
    <p class="local-tag">${esc(e.local)}</p>
    <div class="meta"><span>${e.km ? `${e.km} km · ${e.up.toLocaleString()} m up` : `${e.hours} h on court`}</span><b>${money(e.price)} <span class="muted small">/ person</span></b></div>
    <span class="tiny muted">${left ? `${plural(left, 'date')} open` : 'Full: join the waitlist'}${e.saves ? ` · ${e.saves + (saved(me()).includes(e.id) ? 1 : 0)} want to go` : ''}${playerReviews(r => r.exp === e.id).length ? ` · ★ ${(playerReviews(r => r.exp === e.id).reduce((n, r) => n + r.expStars, 0) / playerReviews(r => r.exp === e.id).length).toFixed(1)}` : ''}</span>
  </a>`;
}
function footer() {
  return `<footer><div class="wrap cols">
    <div><img src="brand/playcay-wordmark-light.svg" alt="Playcay" style="height:34px;margin-bottom:14px"><p>Travel · Play · Belong.<br>The US, Vietnam and Mexico first.</p><p class="tiny" style="margin-top:14px;opacity:.7">Prototype with example Playpals and data.</p></div>
    <div><h4>Play</h4><a href="#explore">Experiences</a><a href="#unlock">Coming next</a>${me() ? '<a href="#me">Your journey</a>' : '<a href="#join">Create your profile</a>'}</div>
    <div><h4>Playpal</h4>${me()?.role === 'host' ? '<a href="#playpal-dash">Your dashboard</a>' : '<a href="#become-playpal">Become a Playpal</a><a href="#playpal-apply">Apply to be a Playpal</a>'}</div>
    <div><h4>Playcay</h4><a href="#brand">Brand guideline</a><a href="#admin">Team console</a></div>
  </div></footer>`;
}

/* ---------- Home ---------- */
// [photo, sport, where the photo is] — the four sports are the headline, so nobody reads the hero as one sport.
// A fourth value keeps the subject in frame when a phone crops the photo to its middle.
const HERO = [['img/hero-hike.jpg', 'Hiking', 'Village paths, Sierra Norte'], ['img/hero-run.jpg', 'Running', 'Sunrise runs with locals'], ['img/hero-pickle.jpg', 'Pickleball', '6 am doubles with the regulars'], ['img/hero-ride.jpg', 'Cycling', 'Golden-hour rides with friends', '58%']];
// Logo accent: the sole from the mark walks across the page, left foot, right foot.
const prints = (n = 7, cls = '') => `<div class="prints ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="brand/playcay-sole.svg" alt="" class="${i % 2 ? 'r' : 'l'}" style="--i:${i}">`).join('')}</div>`;
function home() {
  const total = Object.values(db.interests).reduce((n, c) => n + c.VN + c.MX, 0);
  return `
  <section class="door" aria-label="Playcay">
    <div class="door-win">${HERO.map((h, i) => `<img src="${h[0]}" alt="" class="${i ? '' : 'on'}"${h[3] ? ` style="object-position:${h[3]} 50%"` : ''} ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>`).join('')}</div>
    <div class="wrap in">
      <h1 class="sl"><span class="sr">Hiking, running, pickleball and cycling with locals.</span>${HERO.map((h, i) => `<button type="button" class="sl-s" data-slide="${i}" aria-pressed="${!i}" aria-hidden="true" tabindex="-1">${h[1]}</button>`).join('')}<span class="sl-w" aria-hidden="true">with locals.</span></h1>
      <p class="lead">A verified local takes you along on the trail, road or court they’d be on anyway. The US, Vietnam and Mexico first.</p>
      <div class="cta">${me() ? `<a class="btn sun" href="#explore">Find a date</a>` : `<a class="btn sun" href="#join">Create your profile</a>`}<button class="link light" type="button" data-quiz>Find your trip in 3 taps →</button></div>
    </div>
    <p class="door-cap" id="doorCap">${HERO[0][2]}</p>
  </section>

  <section>${prints()}<div class="wrap">
    <div class="sec-head"><h2 data-split>From outsider<br>to teammate.</h2><p class="muted">No tours, no guides with flags. A Playpal who lives there takes you along on their own Saturday.</p></div>
    <div class="steps">
      ${[['img/how-crew.jpg', 'Tell us how you play', 'Four sports, your level in plain numbers, a link to your Strava. Two minutes.'], ['img/how-playpal.jpg', 'Pick a Playpal’s date', 'Every Playpal is checked by our team: ID, references, a video call and a trial session.'], ['img/how-ride.jpg', 'Arrive ready, then play', 'Your Playpal sends what to bring, how to train and how to get there. Each session stamps your Playcay passport.']].map(([img, t, d], i) => `<div class="step rv"><div class="ph"><img src="${img}" alt="" loading="lazy"><b>${i + 1}</b></div><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}
    </div>
  </div></section>

  <section class="hsports" style="padding:0"><div class="head"><h2 data-split>Four sports.<br>One profile.</h2><p style="max-width:30em;color:#bdb9b0"><b class="count-up" data-n="${total}" style="color:#f7f5f0">${total.toLocaleString()}</b> players have registered interest. Pick yours and we tell you the day a Playpal opens near your trip.</p></div>
    <div class="track">${Object.entries(SPORT).map(([k, s], i) => `<a class="panel-s" href="#join" data-sport="${k}"><img src="${s.img}" alt="" loading="lazy"><span class="n">0${i + 1} / 04</span><h3>${s.name}</h3>${facts([`${Object.values(db.interests[k]).reduce((a, b) => a + b, 0).toLocaleString()} want to play`, ...Object.keys(FLAG).filter(c => db.interests[k][c]).map(c => `${c} ${db.interests[k][c]}`)])}</a>`).join('')}</div>
  </section>
  <div class="marquee" aria-hidden="true"><div class="track">${['Hà Giang', 'Oaxaca', 'Sa Pa', 'Barrancas del Cobre', 'Hà Nội', 'Sierra Norte', 'Thảo Điền'].map(p => `<span>${p}</span><b>✦</b>`).join('')}</div></div>

  <section><div class="wrap">
    <div class="sec-head"><h2 data-split>The way locals<br>already play.</h2><a class="btn sm line" href="#explore">All experiences</a></div>
    <div class="rail">${db.experiences.map(expCard).join('')}</div>
  </div></section>

  <section style="padding-top:0"><div class="wrap countries">
    <div class="country rv"><img src="img/vn-karst.jpg" alt="" loading="lazy"><span class="chip sun" style="justify-self:start;align-self:flex-start">Vietnam</span><h2>Terraces, passes and 5:30 lake loops.</h2><ul>${['Hà Nội', 'Sa Pa', 'Hà Giang', 'Ho Chi Minh City', 'Đà Lạt soon'].map(c => `<li class="chip">${c}</li>`).join('')}</ul><a class="btn light sm" href="#explore" data-country="VN" style="align-self:flex-start">Vietnam Playpals</a></div>
    <div class="country rv"><img src="img/mx-hierve.jpg" alt="" loading="lazy"><span class="chip sun" style="align-self:flex-start">Mexico</span><h2>Canyon paths, village trails, Sunday rides.</h2><ul>${['Oaxaca', 'Sierra Norte', 'Barrancas del Cobre', 'Mexico City soon'].map(c => `<li class="chip">${c}</li>`).join('')}</ul><a class="btn light sm" href="#explore" data-country="MX" style="align-self:flex-start">Mexico Playpals</a></div>
    <div class="country rv"><img src="img/us-peaks.jpg" alt="" loading="lazy"><span class="chip sun" style="align-self:flex-start">United States</span><h2>Players from home, Playpals in their own towns.</h2><ul>${['Boulder', 'Austin soon', 'San Diego soon'].map(c => `<li class="chip">${c}</li>`).join('')}</ul><a class="btn light sm" href="#explore" data-country="US" style="align-self:flex-start">US Playpals</a></div>
  </div></section>

  <section class="night"><div class="wrap trust">
    <div class="rv"><h2 data-split>The badge means<br>we met them.</h2><p class="muted" style="margin:16px 0 26px">Anyone can apply to be a Playpal. Only people who pass every check get the Playpal badge.</p>
      <ul class="checks">${[['ID checked by our verification partner', 'We keep the result, never the document.'], ['Two references and a video call', 'Someone in their sport vouches for them.'], ['A trial session with our team', 'We play the route before you do.'], ['First aid for trails and roads', 'Required for hikes, runs and rides.'], ['A prep list from every Playpal', 'What to bring, how to train and how to get there, before you go.']].map(([a, b], i) => `<li><i>${i + 1}</i><div><b>${a}</b><br><span class="muted">${b}</span></div></li>`).join('')}</ul></div>
    <div class="trust-card rv" data-land>${hostCard(host('lucia'), { actions: `<a class="btn sm sun" href="#playpal-lucia">See Lucía’s profile</a>` })}</div>
  </div></section>

  <section><div class="wrap strava">
    <div class="rv"><h2>Bring your Strava. Keep it yours.</h2><p class="muted" style="margin:16px 0 22px">Paste your Strava profile link and Playpals see a “Strava linked” mark with a button to your profile. If you connect your account, we use your recent runs and rides to suggest your level, and only you see that.</p>
      <p class="small"><b>Your journey is ours to show:</b> every session a Playpal confirms adds a stamp and a Playpal-checked level to your Playcay profile.</p></div>
    <div class="phone rv"><div class="scr">
      <div class="host-line"><span class="avatar">EC</span><div><b>Emma Carter</b><br><span class="tiny muted">San Diego · joined Dec 2026</span></div></div>
      <div class="strava-ok"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fc5200" d="M15.4 17.9l-2.1-4.1h-3.1l5.2 10.2 5.2-10.2h-3.1zM10.3 0L3.3 13.8h4.2l2.8-5.5 2.8 5.5h4.1z"/></svg><div><b>Strava linked</b><br><span class="tiny">Opens Emma’s Strava profile</span></div></div>
      <div class="lvl"><b>Running · R3</b><span class="tiny muted">Checked by Playpal Mai after Hoàn Kiếm at 5:30</span></div>
      <div class="passport">${['Hà Nội', 'Sa Pa', 'Oaxaca', '?'].map((p, i) => `<div class="stamp ${i < 2 ? 'got' : ''}" style="${i < 2 ? 'color:var(--ink)' : ''}">${p}</div>`).join('')}</div>
    </div></div>
  </div></section>

  <section class="sunband">${prints(7, 'ink')}<div class="wrap closing">
    <img class="tile" src="brand/playcay-icon.svg" alt="" data-bounce>
    <h2 data-split>Your next trip has<br>a team waiting.</h2>
    <p style="max-width:32em">Make your profile now. We tell you the day a Playpal opens on your dates, and early players get first pick of seats.</p>
    <div class="cta" style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center">${me() ? `<a class="btn" href="#explore">Find a date</a>` : `<a class="btn" href="#join">Create your profile</a>`}<a class="btn ghost" href="#become-playpal">Be a Playpal in your town</a></div>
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
const filt = { sport: 'all', country: 'all', month: 'all', q: '' };
// Search reads like a traveller types: a place, a sport, a host's name or a language, with or without accents.
const norm = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const hits = (q, ...fields) => !q || norm(q).split(/\s+/).filter(Boolean).every(w => fields.some(f => norm(f).includes(w)));
function exploreResults() {
  const q = filt.q.trim();
  const list = db.experiences.filter(e => { const h = host(e.hostId); return (filt.sport === 'all' || e.sport === filt.sport) && (filt.country === 'all' || e.country === filt.country) && (filt.month === 'all' || e.slots.some(s => s[0].startsWith(filt.month))) && hits(q, e.title, e.city, FLAG[e.country], SPORT[e.sport].name, h.name, h.langs, e.local); });
  const hosts = db.hosts.filter(h => (filt.sport === 'all' || h.sports.includes(filt.sport)) && (filt.country === 'all' || h.country === filt.country) && hits(q, h.name, h.city, FLAG[h.country], h.langs, h.sports.map(k => SPORT[k].name).join(' ')));
  return `${hosts.length ? `<h2 class="sec-t">Playpals${q ? ` for “${esc(q)}”` : ''}</h2><div class="hrail">${hosts.map(h => `<a class="hcard hhead" href="#playpal-${h.id}">${hostHead(h, [`★ ${hostRating(h)}`, `${h.sessions} sessions`, esc(h.city), ...h.sports.map(k => SPORT[k].name + (h.levels?.[k] ? ' ' + esc(h.levels[k].split(' ·')[0]) : ''))])}</a>`).join('')}</div>` : ''}
    <h2 class="sec-t">Routes${q ? ` for “${esc(q)}”` : ''}</h2>
    ${list.length ? `<div class="grid3">${list.map(expCard).join('')}</div>`
      : `<div class="empty"><h3>${q ? `Nothing for “${esc(q)}” yet.` : 'No Playpal for that mix yet.'}</h3><p class="muted">Register interest and we email you the day one opens. Most destinations open at 30 players.</p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="btn sm" href="#unlock">See what opens next</a><button class="btn sm line" type="button" data-clear>Clear search and filters</button></div></div>`}`;
}
function explore() {
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-f="${k}" data-v="${v}" aria-pressed="${filt[k] === v}">${l}</button>`).join('')}</div>`;
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div><h1 class="t-page">Experiences</h1><p class="muted">Led by verified local Playpals. Prices are the Playpal’s, per person.</p></div><button class="btn sm sun" type="button" data-quiz>Find your trip in 3 taps</button></div>
    <div class="search"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="q" type="search" value="${esc(filt.q)}" placeholder="Places, sports, Playpals, languages" aria-label="Search experiences and Playpals" autocomplete="off" enterkeyhint="search"></div>
    <div class="filters">${seg('sport', [['all', 'All sports'], ...Object.entries(SPORT).map(([k, s]) => [k, s.name])])}${seg('country', [['all', 'All countries'], ['US', 'United States'], ['VN', 'Vietnam'], ['MX', 'Mexico']])}
      <label class="sr" for="fm">Month</label><select class="pill" id="fm"><option value="all">Any month</option>${['2027-01', '2027-02', '2027-03'].map(m => `<option value="${m}" ${filt.month === m ? 'selected' : ''}>${new Date(m + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></div>
    <div id="results" aria-live="polite">${exploreResults()}</div>
  </div></div>${footer()}`;
}

/* ---------- Unlock (register interest loop) ---------- */
function unlock() {
  const u = me(), mine = u?.unlocks || [];
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div><h1 class="t-page">Coming next</h1><p class="muted" style="max-width:36em">A destination opens when enough players want it. Add your name, bring a friend, and the first players in get first pick of the Playpal’s dates.</p></div></div>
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
let pendingTap = null; // the tap that sent someone to sign-up, done for them when they're back
let pick = { slot: null, addons: [] }, openOn = null;
function expView(id) {
  const e = exp(id); if (!e) return notFound();
  const h = host(e.hostId), u = me();
  const mine = u && db.requests.find(r => r.expId === e.id && r.userId === u.id && !['declined', 'cancelled'].includes(r.status)), own = u?.hostId === e.hostId;
  return `
  <div class="exp-hero"><img src="${e.img}" alt=""><div class="wrap"><div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap"><span class="chip">${SPORT[e.sport].name}</span><span class="chip sun">Level ${esc(e.level)}</span><span class="chip ink">${esc(e.city)}, ${FLAG[e.country]}</span></div><h1 style="max-width:14ch">${esc(e.title)}</h1></div></div>
  <div class="wrap exp-body">
    <div>
      <p style="font-size:21px;max-width:34em" class="rv">${esc(e.local)}</p>
      <div class="facts rv">${[e.km ? [e.km + ' km', 'Distance'] : [e.hours + ' h', e.sport === 'pickleball' ? 'On court' : 'Session'], e.up != null ? [e.up.toLocaleString() + ' m', 'Climb'] : [esc(e.level), e.sport === 'pickleball' ? 'DUPR range' : 'Level'], [e.hours + ' h', 'With your Playpal'], [e.max, 'Players max']].map(([b, s]) => `<div class="fact"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      ${routeMap(e, e.id)}
      ${journeyHtml(e)}
      <h2 class="sec-t rv">Your Playpal</h2>
      <div class="rv">${hostCard(h, { sport: e.sport, actions: `<a class="btn sm line" href="#playpal-${h.id}">See ${esc(h.name)}’s profile</a>${u?.hostId === h.id ? '' : `<button class="btn sm line" type="button" data-askhost="${h.id}">Message</button>`}` })}</div>
      ${clipsFor(c => c.exp === e.id).length || canClip(e) ? `<h2 class="sec-t rv">Clips from the day</h2>${clipRail(clipsFor(c => c.exp === e.id), e)}` : ''}
      ${(db.photos || []).some(x => x.exp === e.id) ? `<h2 class="sec-t rv">From the day</h2><div class="shots">${db.photos.filter(x => x.exp === e.id).map(x => `<img src="${x.src}" alt="" loading="lazy">`).join('')}</div>` : ''}
      <h2 class="sec-t rv">What players say</h2>${playerReviews(r => r.exp === e.id).length ? `<div class="rvws">${reviewCards(playerReviews(r => r.exp === e.id))}</div>` : `<p class="muted small">No reviews yet. Every player who plays this route is asked, and both sides show at once.</p>`}
      ${prepBlock(e, h)}
      <h2 class="sec-t rv">Good to know</h2>
      <ul class="rv soles"><li>Your level is checked against the Playpal’s range before they confirm. If it is a stretch, they suggest a better date.</li><li>Weather call by the Playpal the evening before. Moved for free, or refunded in full.</li></ul>
    </div>
    <aside class="side" id="book">
      ${own ? `<h3>Your experience</h3><p class="muted small">Players request seats here; you confirm them from your dashboard.</p><a class="btn" href="#playpal-dash">Your dashboard</a>` : mine ? `<h3>You’re on the list</h3><p><span class="status ${mine.status === 'confirmed' ? 'ok' : 'wait'}">${mine.status === 'confirmed' ? 'Confirmed by ' + esc(h.name) : 'Waiting for ' + esc(h.name)}</span></p><p class="muted small">${fmtDate(e.slots[mine.slot][0])} · ${e.slots[mine.slot][1]}</p><a class="btn" href="#me">Open my journey</a><button class="btn line" type="button" data-invdate>Invite a friend</button><p class="note"><button class="link" type="button" data-cancelrq="${mine.id}">Cancel your seat</button> · <button class="link" type="button" data-policy>Cancellation policy</button></p>` : `
      <div class="bk-price"><b>${money(e.price)}</b><span class="muted small">per person</span></div>
      ${pick.note ? `<p class="bk-note small">${esc(pick.note)}</p>` : ''}
      ${wantRow(e, u)}
      <div class="lab">Pick a date</div>
      <div class="slots">${e.slots.map((s, i) => { const left = s[2] - s[3]; return `<button class="slot" type="button" data-slot="${i}" aria-pressed="${pick.slot === i}" ${left ? '' : 'disabled'}><b>${fmtDate(s[0])} · ${s[1]}</b><span class="left">${left ? left + ' left of ' + s[2] + (s[4] && s[3] < s[4] ? ` · runs from ${s[4]}` : '') : 'Full'}</span></button>`; }).join('')}</div>
      ${e.addons.length ? `<div><div class="lab">Gear from ${esc(h.name)}</div>${e.addons.map(a => `<label class="addon"><input type="checkbox" data-addon="${a.id}" ${pick.addons.includes(a.id) ? 'checked' : ''}><span>${esc(a.label)}</span><b>${money(a.price)}</b></label>`).join('')}</div>` : ''}
      <div id="sum"></div>
      <button class="btn sun" type="button" id="reqBtn" ${pick.slot == null ? 'disabled' : ''}>Request a seat</button>${pick.slot == null ? '<p class="tiny muted bk-why">Pick a date first.</p>' : ''}
      <button class="btn line" type="button" data-invdate>Invite a friend</button>
      <p class="note">You pay only when ${esc(h.name)} confirms. <button class="link" type="button" data-policy>Cancellation policy</button></p>`}
    </aside>
  </div>
  ${mine || own ? '' : `<div class="sticky-cta">${pick.slot == null ? `<div><b>${money(e.price)}</b> <span class="muted small">/ person</span></div><a class="btn sun sm" href="#book" data-scroll>Find a date</a>` : `<div><b>${fmtDate(e.slots[pick.slot][0])}</b> <span class="muted small">${e.slots[pick.slot][1]}</span></div><a class="btn sun sm" href="#book" data-scroll>Request a seat</a>`}</div>`}
  <div style="height:80px"></div>${footer()}`;
}
function sumHtml(e) {
  if (pick.slot == null) return '';
  const add = e.addons.filter(a => pick.addons.includes(a.id)).reduce((n, a) => n + a.price, 0);
  const sub = e.price + add, f = svcFee(sub), d = new Date(e.slots[pick.slot][0] + 'T12:00:00');
  d.setDate(d.getDate() - 7);
  return `<div class="row"><span>Session</span><span>${usd(e.price)}</span></div>${add ? `<div class="row"><span>Gear hire</span><span>${usd(add)}</span></div>` : ''}<div class="row"><span>Playcay service fee</span><span>${usd(f)}</span></div><div class="total"><span>Total</span><span>${usd(sub + f)}</span></div>
    <p class="tiny muted">The fee covers secure payment, support and your session cover. Free cancellation until ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}; after that, 50% back until 48 hours before.</p>`;
}

/* ---------- Host profile ---------- */
// One page answers, top to bottom: who they are, how they play, who vouches for them, what a day looks like, and when you can go.
const CHECKS = ['ID checked', 'Two local references', 'Video call', 'Trial session', 'First aid'];
const recBy = id => ((db.recs ||= {})[id] ||= []);
const recCount = h => (h.recs || 0) + recBy(h.id).length;
const playedHost = (u, id) => !!u && (u.history || []).some(x => x.host === id);
// Recommendations: players' own words first, then the ones the host brought from earlier sessions.
function recQuotes(h) {
  const live = recBy(h.id).map(r => { const p = db.users.find(x => x.id === r.by); return p && r.text ? { name: p.name.split(' ')[0], from: (p.home || '').split(', ').pop(), photo: p.photo, text: r.text, href: '#player-' + p.id } : null; }).filter(Boolean);
  return [...live, ...(h.reviews || []).map(([name, from, text]) => ({ name, from, text }))];
}
const recFaces = h => { const q = recQuotes(h).slice(0, 4); return `<span class="rec-faces" aria-hidden="true">${q.map(x => x.photo ? `<img src="${x.photo}" alt="">` : `<i>${esc(x.name[0])}</i>`).join('')}</span>`; };
const nextSlot = h => db.experiences.filter(e => e.hostId === h.id).flatMap(e => e.slots.map((x, i) => [x, e, i]).filter(([x]) => x[3] < x[2])).sort((a, b) => a[0][0] < b[0][0] ? -1 : 1);

// Facts sit on one line and wrap between facts, never inside one, with no dangling "·".
const facts = list => `<span class="hfacts"><span>${list.filter(Boolean).map(f => `<span>${f}</span>`).join('')}</span></span>`;
const langChips = h => h.langs.split(',').map(l => `<span class="hq-chip">${esc(l.trim())}</span>`).join('');
// The host's head: face, name with the badge at its corner, then facts.
const hostHead = (h, list = [`★ ${hostRating(h)}`, `${h.sessions} sessions`, `${esc(h.city)}, ${FLAG[h.country]}`]) =>
  `<img class="face" src="${h.photo}" alt=""><span class="hh-t"><b class="vname">${esc(h.name)}${badge()}</b>${facts(list)}</span>`;
const recLine = (h, to = `#playpal-${h.id}`) => (q => `<a class="hq-rec" href="${to}">${recFaces(h)}<span><b>${plural(recCount(h), 'player')} recommend</b>${q ? `<span class="small">“${esc(q.text)}”</span>` : ''}</span></a>`)(recQuotes(h)[0]);
// The card used wherever a host is introduced: home, the experience page.
function hostCard(h, { sport, actions } = {}) {
  return `<div class="panel hx">
    <a class="hhead" href="#playpal-${h.id}">${hostHead(h)}</a>
    ${sport ? `<dl class="hq-meta"><div><dt>${SPORT[sport].name}</dt><dd><span>${esc(h.levels?.[sport] || 'Checked on the trial session')}</span></dd></div><div><dt>Speaks</dt><dd>${langChips(h)}</dd></div></dl>` : ''}
    ${recLine(h)}
    <div class="acts-row">${actions ?? `<a class="btn sm line" href="#playpal-${h.id}">See ${esc(h.name)}’s profile</a>`}</div>
  </div>`;
}
function hostQuick(h) {
  const q = recQuotes(h)[0], n = recCount(h);
  return `<section class="hq panel" aria-label="${esc(h.name)} at a glance">
    <div class="hq-sports">${h.sports.map(k => `<div class="hq-sport"><img src="${SPORT[k].img}" alt=""><div><b>${SPORT[k].name}</b><span>${esc(h.levels?.[k] || 'Level checked on the trial session')}</span></div></div>`).join('')}</div>
    <a class="hq-rec" href="#recs" data-scroll>${recFaces(h)}<span><b>${plural(n, 'player')} recommend</b>${q ? `<span class="small">“${esc(q.text)}” · ${esc(q.name)}, ${esc(q.from)}</span>` : ''}</span></a>
    <dl class="hq-meta">
      <div><dt>Speaks</dt><dd>${langChips(h)}</dd></div>
      <div><dt>Record</dt><dd><span><b>${h.track?.repeat ?? 0}%</b> come back</span><span><b>${esc(h.track?.reply || '—')}</b> reply</span><span><b>${h.track?.cancels ?? 0}</b> cancelled</span></dd></div>
      <div><dt>Proof</dt><dd>${h.strava ? `${sBadge(h.strava)}<button class="link small" type="button" data-hstrava="${h.id}">Activities</button>` : '<span class="small muted">No Strava: level checked on the trial session.</span>'}</dd></div>
      <div><dt>Checked</dt><dd class="hq-checks">${CHECKS.map(c => `<span>${c}</span>`).join('')}</dd></div>
    </dl>
  </section>`;
}
// The day, step by step. Steps with a distance light up their spot on the route map.
function journeyHtml(e, title = 'How the day goes') {
  const j = (window.JOURNEY || {})[e.id]; if (!j) return ''; let n = 0;
  return `<section class="jr rv" aria-label="${esc(title)}"><h2 class="sec-t">${esc(title)}</h2><ol>${j.map(([t, km, what, why]) => `<li ${km != null ? `data-jkm="${km}" data-jexp="${e.id}" tabindex="0"` : ''}><time>${t}</time><div><b>${esc(what)}</b>${km != null ? `<span class="tiny muted">${km > 0 && km < e.km ? `<i class="jn">${++n}</i>` : ''}km ${km}</span>` : ''}<p class="small">${esc(why)}</p></div></li>`).join('')}</ol></section>`;
}
function postCard(p, open = false) {
  const pu = db.users.find(x => x.id === p.by), h = pu ? null : host(p.by), e = exp(p.exp), clip = p.clip ? db.clips.find(c => c.id === p.clip) : null;
  const imgs = p.imgs || (p.img ? [p.img] : []), place = p.place || e?.city, real = db.posts.includes(p), u = me(), mine = !!u && (p.by === u.id || p.by === u.hostId);
  const when = [fmtDate(p.at), ...(p.vis === 'me' ? [`<span class="only-me">${ICON.lock}Only you</span>`] : [])];
  return `<article class="post rv" id="pc-${p.id}"><header class="hhead sm">${pu ? `${face(pu, 'face')}<span class="hh-t"><a href="#player-${pu.id}"><b class="vname">${esc(pu.name)}</b></a>${facts(when)}</span>` : hostHead(h, when)}${mine && real ? `<button class="link small post-edit" type="button" data-editpost="${p.id}">Edit</button>` : u && real ? `<button class="link small post-edit" type="button" data-report="post">Report</button>` : ''}</header>
    ${place ? `<a class="checkin" href="${pu ? placeHref(pu.id, place) : e ? `#exp-${e.id}` : '#explore'}">${ICON.pin}<span>${esc(place)}${e ? ' · ' + esc(e.title) : ''}${p.day && p.day !== p.at ? ' · ' + fmtDate(p.day) : ''}</span></a>` : ''}
    ${p.text ? `<p>${esc(p.text)}</p>` : ''}
    ${clip ? `<button class="post-media reel" type="button" data-clip="${clip.id}" aria-label="Play video">${clipMedia(clip)}</button>` : imgs.length === 1 ? `<img class="post-media" src="${imgs[0]}" alt="" loading="lazy">` : imgs.length ? `<div class="pm-grid n${Math.min(imgs.length, 4)}">${imgs.slice(0, 4).map(x => `<img src="${x}" alt="" loading="lazy">`).join('')}</div>` : ''}
    ${actBar({ key: clip && !real ? 'clip:' + clip.id : 'post:' + p.id, base: p.props || 0, owner: p.by, post: real && p.vis !== 'me' ? p.id : null, own: real ? p.id : null, clip: clip && !real ? clip.id : null })}
    ${open && real ? cmtBox(p.id, true) : ''}</article>`;
}
const canSee = p => p.vis !== 'me' || (!!me() && (p.by === me().id || p.by === me().hostId));
// Posts and the host's own clips, newest first, as one feed.
const feedOf = h => [...(db.posts ||= []).filter(p => p.by === h.id && canSee(p)), ...clipsFor(c => c.kind === 'host' && c.by === h.id && !db.posts.some(p => p.clip === c.id)).map(c => ({ id: 'v' + c.id, by: h.id, at: c.at, exp: c.exp, text: c.caption, clip: c.id, props: c.props }))].sort((a, b) => b.at.localeCompare(a.at));
const userFeed = u => (db.posts ||= []).filter(p => p.by === u.id && canSee(p)).sort((a, b) => b.at.localeCompare(a.at));
// One block on every personal page: the posts, or the same posts as a photo grid.
function postsBlock(list, empty) {
  const tiles = list.flatMap(p => { const c = p.clip && db.clips.find(x => x.id === p.clip); return c ? [`<button type="button" data-clip="${c.id}" aria-label="Play video">${clipMedia(c)}<i class="gal-v" aria-hidden="true">▶</i></button>`] : (p.imgs || (p.img ? [p.img] : [])).map(x => `<a href="#post-${p.id}" aria-label="Open the post"><img src="${x}" alt="" loading="lazy"></a>`); });
  return `<div class="pg-tabs" role="tablist" aria-label="Show as"><button type="button" role="tab" aria-selected="true" data-pgtab="posts">Posts</button><button type="button" role="tab" aria-selected="false" data-pgtab="gallery">Gallery</button></div>
    <div class="pg-posts">${list.length ? `<div class="feed">${list.map(p => postCard(p)).join('')}</div>` : `<p class="muted small">${empty}</p>`}</div>
    <div class="pg-gal" hidden>${tiles.length ? `<div class="gal">${tiles.join('')}</div>` : `<p class="muted small">Photos and videos from posts land here.</p>`}</div>`;
}

function hostView(id) {
  const h = host(id); if (!h) return notFound();
  const u = me(), mine = u?.hostId === h.id, list = db.experiences.filter(e => e.hostId === id), slots = nextSlot(h), next = slots[0];
  const feed = feedOf(h), recd = u && recBy(h.id).some(r => r.by === u.id);
  const players = playerReviews(r => r.host === h.id && r.user);
  const sideHtml = `
        ${next ? `<div class="panel dark"><span class="tiny" style="opacity:.7">Next open date</span><b class="hp-next">${fmtDate(next[0][0])} · ${next[0][1]}</b><span class="small" style="opacity:.8">${esc(next[1].title)} · ${next[0][2] - next[0][3]} seats left</span>${mine ? '<a class="btn ghost" href="#playpal-dash">Manage your dates</a>' : `<a class="btn sun" href="#exp-${next[1].id}" data-date="${next[1].slots.indexOf(next[0])}">Request a seat</a>`}
          ${slots.length > 1 ? `<ul class="hp-dates">${slots.slice(1, 4).map(([x, e]) => `<li><a href="#exp-${e.id}" data-date="${e.slots.indexOf(x)}">${fmtDate(x[0])} · ${esc(e.title)}</a></li>`).join('')}</ul>` : ''}</div>`
          : `<div class="panel"><b>No open dates</b><p class="small muted">Follow ${esc(h.name)} and we tell you the day a date opens.</p>${mine ? '' : followBtn(h.id)}</div>`}
`;
  return `<div class="hp">
    <header class="hp-cover"><img src="${list[0]?.img || h.photo}" alt="" fetchpriority="high"><div class="wrap hp-id">
      <img class="hp-face" src="${h.photo}" alt="${esc(h.name)}">
      <div><p class="hp-where">${esc(h.city)} · ${FLAG[h.country]}</p><h1 class="vname">${esc(h.name)}${badge(true)}</h1>
        <p class="hp-line">★ ${hostRating(h)} · ${h.sessions} sessions · Playpal since ${esc(h.since)}</p>
        <div class="hp-follow">${mine ? `<button class="btn sm sun" type="button" data-newpost>New post</button><a class="btn sm line" href="#playpal-dash">Your dashboard</a>` : `${followBtn(h.id, true)}<button class="btn sm ghost" type="button" data-askhost="${h.id}">Message</button>`}<span class="small">${(n => `${n} ${n === 1 ? 'follower' : 'followers'}`)((h.followers || 0) + followers(h.id))}</span></div></div></div></header>
    <div class="wrap hp-grid">
      <div class="hp-main">
        ${hostQuick(h)}
        <div class="hp-side-m">${sideHtml}</div>
        <section><h2>About ${esc(h.name)}</h2><p class="hp-story">${esc(h.bio)}</p></section>
        <section><h2>Routes</h2><div class="grid3 hp-routes">${list.map(expCard).join('')}</div></section>
        <section id="posts"><div class="sec-h"><h2>Posts</h2></div>
          ${postsBlock(feed, mine ? 'Post trail news, a photo or a short video from your last session. Followers see it first.' : `${esc(h.name)} hasn’t posted yet. Follow to see the first one.`)}</section>
        <section id="recs"><div class="sec-h"><h2>Recommendations</h2>${!mine && playedHost(u, h.id) ? `<button class="btn sm ${recd ? 'line' : 'sun'}" type="button" data-rec="${h.id}" aria-pressed="${!!recd}">${recd ? 'You recommend ' + esc(h.name) : 'Recommend ' + esc(h.name)}</button>` : ''}</div>
          <p class="small muted">${playedHost(u, h.id) || mine ? 'Only players who played a session with the Playpal can recommend them.' : `Only players who played with ${esc(h.name)} can recommend. Ratings come from both sides after each session.`}</p>
          ${players.length ? `<div class="rvws">${reviewCards(players)}</div>` : ''}
          <div class="hp-reviews">${recQuotes(h).map(r => `<figure class="panel rv"><blockquote>“${esc(r.text)}”</blockquote><figcaption>${r.href ? `<a href="${r.href}"><b>${esc(r.name)}</b></a>` : `<b>${esc(r.name)}</b>`} · ${esc(r.from)}</figcaption></figure>`).join('')}</div></section>
      </div>
      <aside class="hp-side">${sideHtml}</aside>
    </div>
    ${next && !mine ? `<div class="sticky-cta"><div><b>${fmtDate(next[0][0])}</b> <span class="muted small">${next[0][2] - next[0][3]} seats</span></div><a class="btn sun sm" href="#exp-${next[1].id}" data-date="${next[1].slots.indexOf(next[0])}">Request a seat</a></div>` : ''}
  </div>${footer()}`;
}
// Check in: the sessions you played first (a Playpal's own routes), then any Playcay place, or none.
function checkinOpts(u) {
  const own = u.hostId ? db.experiences.filter(e => e.hostId === u.hostId).map(e => [`${e.city}|${e.id}|`, `${e.city} · ${e.title}`])
    : (u.history || []).slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => exp(x.exp)).map((e, i, l, d = u.history.slice().sort((a, b) => b.date.localeCompare(a.date))[i].date) => [`${e.city}|${e.id}|${d}`, `${fmtDate(d)} · ${e.city} · ${e.title}`]);
  const cities = [...new Set(db.experiences.map(e => e.city))].map(c => [`${c}||`, c]);
  return { own, cities };
}
const short = l => { const p = l.split(' · '); return p.length > 2 ? `${p.at(-1)} · ${p[0].replace(/^\w+, /, '')}` : l; };
function postDrawer(pre = {}) {
  const u = me(); if (!u) return; const p = pre.editpost && db.posts.find(x => x.id === pre.editpost), o = checkinOpts(u);
  // A new post checks in to a session only when it came from one or was played this week: an old visit never gets today's post.
  const last = !u.hostId && o.own[0]?.[0], recent = last && Date.now() - new Date(last.split('|')[2] + 'T12:00') < CHECKIN_RECENT_DAYS * 864e5;
  const cur = p ? `${p.place || ''}|${p.exp || ''}|${p.day || ''}` : pre.cur || (pre.place ? `${pre.place}||` : recent ? last : '||');
  const extra = cur && cur !== '||' && ![...o.own, ...o.cities].some(([v]) => v === cur) ? [[cur, cur.split('|')[0]]] : [];
  const all = [...o.own, ...extra, ...o.cities, ['||', 'No place']], label = v => short((all.find(x => x[0] === v) || all.at(-1))[1]);
  // The chosen session reads name first, so a cut keeps what matters.
  // A session shows its name on one line and the day and place under it, so neither wraps.
  const opt = ([v, l], i, x, parts = l.split(' · ')) => `<button type="button" role="radio" aria-checked="${v === cur}" data-cipick="${esc(v)}" aria-label="${esc(l)}">${parts.length > 1 ? `<b>${esc(parts.at(-1))}</b><span class="tiny muted">${esc(parts.slice(0, -1).join(' · '))}</span>` : esc(l)}</button>`;
  openDrawer(`<p class="hp-where">${esc(u.hostId ? host(u.hostId).name : u.name.split(' ')[0])} · ${p ? 'edit post' : 'new post'}</p><h2>${p ? 'Edit your post' : 'Share a moment'}</h2>${pre.lead ? `<p class="muted">${esc(pre.lead)}</p>` : ''}
    <form id="postForm" data-edit="${p?.id || ''}" style="display:grid;gap:18px">
      <div class="field"><label for="po-t">What happened?</label><textarea id="po-t" rows="4" maxlength="500" placeholder="${u.hostId ? 'Trail news, the weather this week, a moment from the last session' : 'The view at the top, the pace, the food after'}">${esc(p?.text || '')}</textarea><span class="hint">Phone numbers, emails and links are hidden, like in chats.</span></div>
      ${p ? `<p class="small muted">Photos and videos stay as posted. To change them, delete the post and share it again.</p>` : `<div class="field"><span class="lab">Photos or a video</span><label class="btn line po-pick"><span>Add photos or a video</span><input id="po-m" type="file" accept="image/*,video/*" multiple></label><div class="po-thumbs" id="po-thumbs"></div><span class="hint">Up to ${POST_PHOTOS_MAX} photos, or one video up to ${CLIP_MAX_S} seconds. Other players’ faces only with their OK.</span></div>`}
      <div class="field"><span class="lab" id="po-cl">Check in</span><input type="hidden" id="po-c" value="${esc(cur || '||')}">
        <button class="ci-now" type="button" data-ci aria-expanded="false" aria-controls="po-ci">${ICON.pin}<span>${esc(label(cur || '||'))}</span><i>Change</i></button>
        <div class="ci-list" id="po-ci" role="radiogroup" aria-labelledby="po-cl" hidden>${o.own.length ? `<p class="tiny">${u.hostId ? 'Your routes' : 'Your sessions'}</p>${o.own.map(opt).join('')}` : ''}${extra.map(opt).join('')}<p class="tiny">Other places</p>${o.cities.map(opt).join('')}${opt(['||', 'No place'], 0)}</div>
        <span class="hint">${u.hostId ? 'The route your post is about.' : 'The place goes into your passport with the post.'}</span></div>
      <div class="field"><label for="po-v">Who sees it</label><select id="po-v"><option value="all">Everyone</option><option value="me"${p?.vis === 'me' ? ' selected' : ''}>Only me: a private memory</option></select></div>
      <div class="acts-row"><button class="btn sun" type="submit">${p ? 'Save' : 'Post'}</button><button class="btn line" type="button" data-close>${pre.lead ? 'Not now' : 'Cancel'}</button>${p ? `<button class="btn line danger" type="button" data-delpost="${p.id}">Delete post</button>` : ''}</div>
    </form>`);
}
const CHECKIN_RECENT_DAYS = 7; // a session from the last week is still "today's trip"
const POST_PHOTOS_MAX = 4; // a moment, not an album: four tiles fill one grid
async function savePost(f) {
  const u = me(), [text, hid] = mask($('#po-t', f).value.trim()), [place, ex, day] = $('#po-c', f).value.split('|'), vis = $('#po-v', f).value;
  const edit = f.dataset.edit && db.posts.find(p => p.id === f.dataset.edit);
  if (edit) { Object.assign(edit, { text, place: place || null, exp: ex || null, day: day || null, vis }); save(); closeDrawer(); render(); return toast(hid ? 'Saved. A contact detail was hidden.' : 'Saved.'); }
  const files = [...$('#po-m', f).files], video = files.find(x => x.type.startsWith('video/')), photos = files.filter(x => x.type.startsWith('image/'));
  if (!text && !files.length) return toast('Write a line or add a photo first.');
  if (video && files.length > 1) return toast('Pick photos or one video, not both.');
  if (photos.length > POST_PHOTOS_MAX) return toast(`Up to ${POST_PHOTOS_MAX} photos in one post. Pick your best ${POST_PHOTOS_MAX}.`);
  const p = { id: 'p' + Date.now().toString(36), by: u.hostId || u.id, at: new Date().toISOString().slice(0, 10), place: place || null, exp: ex || null, day: day || null, vis, text };
  if (video) {
    let v; try { v = await readClip(video); } catch { return toast('That video didn’t open. Try an MP4 or MOV from your phone.'); }
    if (v.secs > CLIP_MAX_S + 2) { URL.revokeObjectURL(v.url); return toast(`That video is ${v.secs} seconds. Trim it to ${CLIP_MAX_S} or less.`); }
    const c = { id: 'c' + Date.now().toString(36), exp: p.exp, by: p.by, kind: u.hostId ? 'host' : 'player', poster: v.poster, caption: text.slice(0, 80), secs: Math.max(v.secs, 1), at: p.at };
    db.clips.push(c); clipSrc[c.id] = v.url; p.clip = c.id;
  } else if (photos.length) { try { p.imgs = await Promise.all(photos.map(x => shrinkPhoto(x, 1200))); } catch { return toast('A photo didn’t open. Try JPG or PNG.'); } }
  db.posts.unshift(p); save(); closeDrawer(); render();
  const show = () => { const c = $('#pc-' + p.id); if (!c) return; c.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); c.classList.add('fresh'); };
  if ($('#pc-' + p.id)) show(); else { location.hash = u.hostId ? 'playpal-' + u.hostId : 'player-' + u.id; setTimeout(show, 900); }
  toast(vis === 'me' ? `Saved as a private memory. Only you see it.${hid ? ' A contact detail was hidden.' : ''}` : `${hid ? 'Posted. A contact detail was hidden.' : 'Posted.'}${p.place && !u.hostId ? ` ${p.place} is in your passport.` : ''}`);
}

/* ---------- Join wizard (player profile) ---------- */
const ART_POS = { 'img/join-finish.jpg': '50% 12%', 'img/join-group.jpg': '50% 18%', 'img/app-ride.jpg': '50% 22%', 'img/join-road.jpg': '78% 50%' };
const artImg = src => `<img src="${src}" alt=""${ART_POS[src] ? ` style="object-position:${ART_POS[src]}"` : ''}>`;
const JOIN_ART = ['img/join-run3.jpg', 'img/join-finish.jpg', 'img/join-friends.jpg', 'img/join-group.jpg', 'img/join-road.jpg'];
const JOIN_Q = ['Strangers on the trail at 7, friends by lunch.', 'Same level, same pace, no awkward first mile.', 'Tell us when. We tell you who.', 'Your miles already say who you are.', 'One profile. Every trip from here.'];
let draft = (() => { try { return JSON.parse(sessionStorage.getItem('pc.join')) || null; } catch { return null; } })() || { step: 0, sports: [], levels: {}, countries: [], month: '', strava: '', name: '', email: '', home: '' };
const keepDraft = () => { try { sessionStorage.setItem('pc.join', JSON.stringify(draft)); } catch {} };
function join() {
  const st = draft.step, N = 5;
  const prog = `<div class="prog" aria-label="Step ${st + 1} of ${N}">${Array.from({ length: N }, (_, i) => `<i class="${i < st ? 'done' : i === st ? 'now' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (st === 0) body = `<h2>What do you love to play?</h2><p class="muted">Pick one or more. You can add sports later.</p>
    <div class="pick">${Object.entries(SPORT).map(([k, s]) => `<button type="button" data-pick="${k}" aria-pressed="${draft.sports.includes(k)}"><img src="${s.img}" alt="">${s.name}</button>`).join('')}</div>`;
  if (st === 1) body = `<h2>How do you play?</h2><p class="muted">Honest is best: Playpals match the pace to the group.</p>
    <div class="levels">${draft.sports.map(k => `<div class="lvl"><div class="lvl-h"><img src="${SPORT[k].img}" alt=""><div><b>${SPORT[k].name}</b><span class="small muted">${SPORT[k].scaleNote}</span></div></div><div class="lvl-opts ${SPORT[k].scale.some(l => l.includes(' · ')) ? '' : 'short'}" role="group" aria-label="${SPORT[k].name} level">${SPORT[k].scale.map(l => { const [c, d] = l.split(' · '); return `<button type="button" data-lvl="${k}" data-v="${esc(l)}" aria-pressed="${draft.levels[k] === l}"><b>${esc(c)}</b>${d ? `<span>${esc(d)}</span>` : ''}</button>`; }).join('')}</div>${k === 'pickleball' ? duprRow() : ''}</div>`).join('')}</div>`;
  if (st === 2) body = `<h2>Where are you heading?</h2><p class="muted">We use this to tell you when a Playpal opens on your dates.</p>
    <div class="pick">${[['US', 'USA', 'img/ctry-us.jpg'], ['VN', 'Vietnam', 'img/ctry-vn.jpg'], ['MX', 'Mexico', 'img/ctry-mx.jpg']].map(([k, l, im]) => `<button type="button" data-ctry="${k}" aria-pressed="${draft.countries.includes(k)}"><img src="${im}" alt="">${l}</button>`).join('')}</div>
    <div class="field"><label for="jm">When, roughly?</label><select id="jm"><option value="">Not sure yet</option>${['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].map(m => `<option value="${m}" ${draft.month === m ? 'selected' : ''}>${new Date(m + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></div>`;
  if (st === 3) { const id = stravaId(draft.strava); body = `<h2>Link your Strava</h2><p class="muted">Optional, and it helps Playpals say yes faster.</p>
    <div class="field"><label for="js">Your Strava profile link</label><input id="js" inputmode="url" autocomplete="url" placeholder="strava.app.link/… or strava.com/athletes/…" value="${esc(draft.strava)}"><span class="hint">In the Strava app: You › Share profile › Copy link.</span>${draft.strava && !id ? '<span class="err">That doesn’t look like a Strava profile link.</span>' : ''}</div>
    ${id ? `<div class="strava-ok"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fc5200" d="M15.4 17.9l-2.1-4.1h-3.1l5.2 10.2 5.2-10.2h-3.1zM10.3 0L3.3 13.8h4.2l2.8-5.5 2.8 5.5h4.1z"/></svg><div><b>Strava linked</b><br><span class="tiny">${id === 'pending' ? 'Share link saved. We open it once to find your athlete page.' : 'Athlete ' + esc(id)}</span></div></div>
    <div class="panel" style="background:var(--cream)"><b>Want a level suggestion?</b><p class="small muted">Connect with Strava and we read your last 90 days to suggest your level. Only you see it; Playpals only see “Strava linked”.</p><button class="btn sm line" type="button" data-oauth>Connect with Strava</button></div>` : ''}`; }
  if (st === 4) body = `<h2>Last bit: who are you?</h2><p class="muted">Playpals see your first name, sports and levels. Never your email.</p>
    <div class="field"><label for="jn">Full name</label><input id="jn" autocomplete="name" value="${esc(draft.name)}" required></div>
    <div class="field"><label for="je">Email</label><input id="je" type="email" autocomplete="email" value="${esc(draft.email)}" required><span class="hint">We send one email when a Playpal opens on your dates. That’s it.</span></div>
    <div class="field"><label for="jh">Home city</label><input id="jh" autocomplete="address-level2" value="${esc(draft.home)}" placeholder="San Diego, US"></div>`;
  const ok = [draft.sports.length > 0, draft.sports.every(k => draft.levels[k]), draft.countries.length > 0, !draft.strava || !!stravaId(draft.strava), /\S+@\S+\.\S+/.test(draft.email) && draft.name.trim().length > 1][st];
  return `<div class="wiz"><div class="art">${artImg(JOIN_ART[st])}<blockquote>${JOIN_Q[st]}</blockquote></div>
    <form class="form" id="joinForm" novalidate>${prog}${body}
      <div class="wiz-nav">${st ? '<button class="link" type="button" data-back>Back</button>' : `<a class="link" href="#${esc(JSON.parse(sessionStorage.getItem('pc.after') || 'null')?.r || 'home')}">Cancel</a>`}<button class="btn ${st === 4 ? 'sun' : ''}" type="submit" ${ok ? '' : 'disabled'}>${st === 3 && !draft.strava ? 'Skip for now' : st === 4 ? 'Create your profile' : 'Continue'}</button></div>
    </form></div>`;
}
// A Strava share link (strava.app.link) is resolved server-side to /athletes/<id>; a direct profile URL carries the id.
// DUPR's own logo waits on DUPR's written OK (its terms: no use of its marks unless authorized), so the tile is our type, not theirs.
const DUPR_TILE = '<span class="dupr-tile" aria-hidden="true">DUPR</span>';
const duprOf = () => location.hash === '#join' ? draft.dupr : me()?.dupr;
function duprCard(dp, own) {
  if (!dp) return `<div class="dupr-card">${DUPR_TILE}<div><b>Have a DUPR rating?</b><span class="small muted">Connect it and Playpals see a verified level, not a guess.</span></div><button class="btn sm" type="button" data-dupr>Connect</button></div>`;
  return `<div class="dupr-card on">${DUPR_TILE}<div><b>Doubles ${dp.rating.toFixed(2)}${dp.singles ? ` · Singles ${dp.singles.toFixed(2)}` : ''}</b><span class="small muted">${dp.id ? `DUPR ID ••••${esc(dp.id)} · ` : ''}updated today</span></div><span class="lvl-tag ok">Verified by DUPR</span>${own ? '<button class="link small" type="button" data-duprx>Disconnect</button>' : ''}</div>`;
}
const duprRow = () => duprCard(draft.dupr, true);
function duprDrawer(stage) {
  if (stage === 'ask') return openDrawer(`<div class="dupr-pair">${DUPR_TILE}<i></i><img src="brand/playcay-mark.svg" alt=""></div>
    <h2>Connect your DUPR rating</h2><p class="muted" style="margin:0">Playpals see your rating as verified, so you skip the level check on court and get confirmed faster.</p>
    <div class="dupr-share"><div><b class="small">DUPR shares with Playcay</b><ul><li>Your DUPR ID</li><li>First name and last initial</li><li>Doubles and singles ratings</li><li>Birth year</li></ul></div>
      <div><b class="small">You choose on DUPR’s screen</b><ul><li>Full name</li><li>Gender</li><li>Location</li></ul></div></div>
    <div class="dupr-never"><b class="small">We never</b><span class="small">post matches for you, or share your rating outside Playcay. Disconnect any time.</span></div>
    <button class="btn sun" type="button" data-duprgo>Continue to DUPR</button>
    <p class="tiny muted" style="margin:0;text-align:center">You sign in on DUPR’s own page. Playcay never sees your password.</p>`);
  if (stage === 'wait') return openDrawer(`<h2>Signing in with DUPR</h2>
    <div class="dupr-frame" role="img" aria-label="DUPR’s sign-in page"><div class="df-bar"><i></i><i></i><i></i><span>dashboard.dupr.com</span></div><div class="df-body"><span class="df-spin"></span><b>DUPR’s sign-in opens here</b><span class="tiny muted">Prototype: you sign in, agree to share, and come back.</span></div></div>`);
  const dp = duprOf();
  openDrawer(`<div class="dupr-pair">${DUPR_TILE}<i class="ok"></i><img src="brand/playcay-mark.svg" alt=""></div>
    <h2>DUPR connected</h2>
    <div class="dupr-big"><div><span class="tiny">Doubles</span><b>${dp.rating.toFixed(2)}</b></div><div><span class="tiny">Singles</span><b>${dp.singles.toFixed(2)}</b></div></div>
    <p class="small" style="margin:0">Your pickleball level on Playcay is now <b>${esc(lvlBucket(dp.rating))}</b>, from your DUPR doubles rating. It updates when DUPR does.</p>
    <button class="btn" type="button" data-close>Done</button>`);
}
// The self-declared scale is New, 2.5 ... 4.5+: a rating rounds down to its half step.
const lvlBucket = r => r < 2.5 ? 'New' : r >= 4.5 ? '4.5+' : (Math.floor(r * 2) / 2).toFixed(1);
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
  if (!st) return `<form class="pp-link" data-sform="${who}"><label class="tiny" for="ps-${who}">Link your Strava</label><div style="display:flex;gap:8px"><input id="ps-${who}" inputmode="url" placeholder="strava.app.link/… or strava.com/athletes/…" required><button class="btn sm" type="submit">Link</button></div><span class="tiny ${dark ? '' : 'muted'}">In the Strava app: Profile, Share, Copy link.</span></form>`;
  return `<div class="sp">${sBadge(st)}<div style="display:flex;gap:8px;flex-wrap:wrap">${stravaBtn(st)}${st.verified ? '' : `<button class="btn sm ${dark ? 'ghost' : 'line'}" type="button" data-sverify="${who}">Verify with Strava</button>`}</div>
    <span class="tiny ${dark ? '' : 'muted'}">${st.verified ? (who === 'host' ? 'Players see your Strava as verified on your profile.' : 'Playpals see your Strava as verified on every request.') : 'Sign in with Strava once so we can confirm this account is yours.'}</span></div>`;
}
function historyList(items, empty, uid) {
  if (!items?.length) return `<p class="muted small">${empty}</p>`;
  return items.map(x => { const e = exp(x.exp), h = host(x.host); return `<div class="hist"><img src="${h.photo}" alt=""><div><b>${esc(e.title)}</b><span class="small muted">${fmtDate(x.date)} · with ${esc(h.name)}</span><blockquote>“${esc(x.note)}”</blockquote>${uid ? actBar({ key: `h:${uid}:${x.exp}:${x.date}`, owner: uid }) : ''}${uid && uid === me()?.id ? `<button class="btn sm line" type="button" data-newpost="${esc(e.city)}|${e.id}|${x.date}">Share a moment from this day</button>` : ''}</div></div>`; }).join('');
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
    <div class="pp-sports">${Object.entries(u.sports).map(([k, l]) => `<div class="pp-sport rv"><img src="${SPORT[k].img}" alt="" loading="lazy"><div><span class="tiny">${SPORT[k].name}</span>${k === 'pickleball' && u.dupr ? `<b>DUPR ${u.dupr.rating.toFixed(2)}</b><span class="small">Doubles rating, read from DUPR</span><span class="lvl-tag ok">Verified by DUPR</span>` : `<b>${esc(l.split(' · ')[0])}</b><span class="small">${esc(l.split(' · ')[1] || SPORT[k].scaleNote)}</span><span class="lvl-tag ${u.checked?.[k] ? 'ok' : ''}">${u.checked?.[k] ? 'Checked by Playpal' : 'Self-declared'}</span>`}</div></div>`).join('')}</div>
    ${me() && playedWith(me()).includes(u) ? `<div class="panel" style="margin-bottom:22px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span class="small">You played together, so you can message ${first}.</span><span class="acts-row"><button class="btn sm sun" type="button" data-dm="${u.id}">Message ${first}</button>${followBtn(u.id)}</span></div>` : ''}
    ${(m => `<section class="pl-sec"><div class="sec-h"><h2>Passport</h2><span class="acts-row">${m.length ? `<a class="link small" href="#passport-${u.id}">See all</a>` : ''}</span></div>${m.length ? `<div class="pc-grid">${placeCards(u)}</div>` : `<p class="muted small">${me()?.id === u.id ? 'Each session stamps its place here, and so does each post you check in.' : first + '’s places show here after a first session.'}</p>`}</section>`)(placesOf(u))}
    <section class="pl-sec" id="posts"><div class="sec-h"><h2>Posts</h2>${me()?.id === u.id ? '<button class="btn sm sun" type="button" data-newpost>New post</button>' : ''}</div>${postsBlock(userFeed(u), me()?.id === u.id ? 'Share a moment from a session: the view, the pace, the food after. It builds your page and your passport.' : first + ' hasn’t posted yet.')}</section>
    ${clipsFor(c => c.by === u.id).length ? `<h3 style="margin:8px 0 12px">Reels</h3>${reelGrid(clipsFor(c => c.by === u.id))}<div style="height:22px"></div>` : ''}
    <div class="panel"><h3>Played with Playcay</h3>${historyList(u.history, `${first} hasn’t played a Playcay session yet. After each one, the Playpal adds a line here.`, u.id)}</div>
  </div></div>${footer()}`;
}
// DUPR lets partners read a rating only after the player signs in with DUPR (no typed DUPR IDs), so a rating shown is always verified.
const lvlText = (u, k, l) => k === 'pickleball' && u?.dupr ? `DUPR ${u.dupr.rating.toFixed(2)} ✓` : l.split(' ·')[0];
function finishJoin() {
  const id = 'u' + Date.now().toString(36);
  const sid = stravaId(draft.strava);
  db.users.push({ id, name: draft.name.trim(), email: draft.email.trim(), home: draft.home.trim(), photo: null, role: 'player', joined: new Date().toISOString().slice(0, 10), sports: draft.levels, strava: draft.strava ? { url: draft.strava.trim(), athleteId: sid, connected: false } : null, dupr: draft.dupr || null, trips: draft.countries.map(c => ({ country: c, month: draft.month })), stamps: [], unlocks: [] });
  draft.sports.forEach(k => draft.countries.forEach(c => db.interests[k][c]++));
  db.session = { as: 'emma', me: id, fresh: true };
  save(); draft = { step: 0, sports: [], levels: {}, countries: [], month: '', strava: '', name: '', email: '', home: '' }; keepDraft();
  // Back to what they were doing before the profile: a date they picked, or the Playpal application.
  const after = JSON.parse(sessionStorage.getItem('pc.after') || 'null'); sessionStorage.removeItem('pc.after');
  if (after?.r?.startsWith('exp-') && after.slot != null) { delete db.session.fresh; save(); openOn = { r: after.r, slot: after.slot, addons: after.addons || [], book: true, note: after.note || `Profile made. Send your request to ${host(exp(after.r.slice(4)).hostId).name}.` }; location.hash = after.r; }
  else { if (after?.tap) pendingTap = { r: after.r, sel: after.tap }; location.hash = after?.r || 'me'; }
  confetti();
}

/* ---------- Player dashboard ---------- */
function meView() {
  const u = me(); if (!u) return gate('Make your profile to see your journey.', 'join', 'Create your profile');
  const fields = [u.name, u.email, u.home, Object.keys(u.sports).length, u.strava, u.trips.length, u.photo];
  const pct = Math.round(fields.filter(Boolean).length / fields.length * 100);
  const reqs = db.requests.filter(r => r.userId === u.id);
  const matches = db.experiences.filter(e => u.sports[e.sport] && u.trips.some(t => t.country === e.country));
  // The passport has a page per country and a stamp per place a host plays: it grows when a host opens a new place.
  const byC = Object.keys(FLAG).sort((a, b) => u.trips.some(t => t.country === b) - u.trips.some(t => t.country === a)).map(cc => [cc, [...new Map(db.experiences.filter(e => e.country === cc).map(e => [e.city, e])).values()]]).filter(([, l]) => l.length);
  const places = byC.flatMap(([, l]) => l);
  const got = new Set((u.stamps || []).map(s => s[1]));
  const countries = new Set((u.stamps || []).map(s => db.experiences.find(x => x.city === s[1])?.country).filter(Boolean));
  const goals = [['1', 'First session with a Playpal', got.size >= 1], ['2', 'Play two sports', new Set((u.stamps || []).map(s => s[0])).size >= 2], ['VN', 'Stamps in two countries', countries.size >= 2], ['5', 'Five places in your passport', got.size >= 5]];
  return `<div class="page"><div class="wrap">
    ${db.session.fresh ? `<div class="done-card rv" style="margin-bottom:22px"><div class="pass-head"><h2>You’re in, ${esc(u.name.split(' ')[0])}.</h2><img src="brand/playcay-mark-light.svg" alt="" style="width:56px"></div><p>${matches.length ? `${matches.length === 1 ? 'One Playpal already matches' : matches.length + ' Playpals already match'} your sports and trip.` : 'No Playpal matches yet. We email you the day one opens.'} Players who complete their profile get confirmed about twice as often.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn sun sm" href="#explore">See your matches</a><button class="btn ghost sm" type="button" data-invite>Invite a teammate</button></div></div>` : ''}
    ${toReview(u).map(x => `<div class="nudge rv"><img src="${exp(x.exp).img}" alt=""><div><b>How was ${esc(exp(x.exp).title)}?</b><span class="small muted">${fmtDate(x.date)} with ${esc(host(x.host).name)}. Your review helps the next player pick, and shows next to ${esc(host(x.host).name)}’s note about you.</span></div><button class="btn sm sun" type="button" data-review="${x.exp}|${x.date}">Review the day</button></div>`).join('')}
    <section class="pp">
      <div class="pp-face">${u.photo ? `<img src="${u.photo}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</div>
      <div class="pp-who"><p class="hp-where">My journey · ${esc(u.home || 'Home city not set')}</p><h1>${esc(u.name)}</h1><span class="acts-row pp-acts"><button class="btn sm ghost pp-edit" type="button" data-editprofile>Edit profile</button><a class="btn sm ghost" href="#player-${u.id}">Your page</a></span>
        <p class="small" style="opacity:.75">Joined ${new Date((u.joined || '2026-12-01') + 'T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} · ${(u.stamps || []).length} ${(u.stamps || []).length === 1 ? "session" : "sessions"} played · ${u.trips.length} ${u.trips.length === 1 ? "trip" : "trips"} planned</p></div>
      <div class="pp-strava">${stravaPanel(u.strava, 'me', true)}</div>
    </section>
    <div class="pp-sports">${Object.entries(u.sports).map(([k, l]) => `<div class="pp-sport rv"><img src="${SPORT[k].img}" alt="" loading="lazy"><div><span class="tiny">${SPORT[k].name}</span>${k === 'pickleball' && u.dupr ? `<b>DUPR ${u.dupr.rating.toFixed(2)}</b><span class="small">Doubles rating, read from DUPR</span><span class="lvl-tag ok">Verified by DUPR</span>` : `<b>${esc(l.split(' · ')[0])}</b><span class="small">${esc(l.split(' · ')[1] || SPORT[k].scaleNote)}</span><span class="lvl-tag ${u.checked?.[k] ? 'ok' : ''}">${u.checked?.[k] ? 'Checked by Playpal' : 'Self-declared'}</span>`}</div></div>`).join('')}</div>
    ${u.sports.pickleball ? (u.dupr ? `<div class="dupr-own">${facts(['Pickleball', `DUPR ID ••••${esc(u.dupr.id || '')}`, 'updated today'])}<button class="link small" type="button" data-duprx>Disconnect DUPR</button></div>` : `<div class="dupr-own">${duprCard(null, true)}</div>`) : ''}
    <div class="dash">
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel"><h3>Requests</h3>${reqs.length ? reqs.map(r => { const e = exp(r.expId); return `<div class="row"><a href="#exp-${e.id}" style="text-decoration:none"><b>${esc(e.title)}</b><br>${facts([fmtDate(e.slots[r.slot][0]), e.slots[r.slot][1], 'with ' + esc(host(e.hostId).name)])}</a>${r.status === 'confirmed' ? `<a class="btn sm" href="#trip-${r.id}">Get ready</a>` : `<span class="status ${{ requested: 'wait', declined: 'no', cancelled: 'no', done: 'ok' }[r.status]}">${{ requested: 'Waiting for ' + host(e.hostId).name, declined: host(e.hostId).name + ' suggests another date', cancelled: 'You cancelled', done: 'Played · stamped' }[r.status]}</span>`}</div>`; }).join('')
          : `<p class="muted">Nothing booked yet. ${matches.length === 1 ? 'One experience matches' : matches.length + ' experiences match'} you right now.</p><a class="btn sm" href="#explore" style="justify-self:start">Find a date</a>`}</div>
        <div class="panel dark pass"><div class="pass-top"><h3 class="t-panel">Playcay passport</h3><span class="tiny">${got.size} of ${plural(places.length, 'place')} · ${countries.size} ${countries.size === 1 ? 'country' : 'countries'}</span></div>
          ${byC.map(([cc, list]) => { const n = list.filter(e => got.has(e.city)).length, trip = u.trips.find(t => t.country === cc);
            return `<div class="pass-c"><div class="pass-ch"><b>${FLAG[cc]}</b><span class="tiny">${n} of ${list.length}${trip ? ` · your trip${trip.month ? ' ' + new Date(trip.month + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''}` : ''}</span></div>
              <div class="pass-row">${[...list].sort((a, b) => got.has(b.city) - got.has(a.city)).map(e => { const st = (u.stamps || []).find(s => s[1] === e.city);
                return st ? `<button class="stamp got" type="button" data-stamp="${esc(e.city)}" aria-label="${esc(e.city)}, stamped. See that session"><span>${esc(e.city.split(',')[0])}</span><i>${SPORT[st[0]]?.name || ''}</i></button>`
                  : `<a class="stamp-next" href="#exp-${e.id}"><span>${esc(e.city.split(',')[0])}</span><i>${SPORT[e.sport].name} with ${esc(host(e.hostId).name)}</i></a>`; }).join('')}</div></div>`; }).join('')}
          <div class="goals">${goals.map(([i, l, ok]) => `<div class="goal ${ok ? 'got' : ''}"><i>${ok ? '✓' : i}</i><span>${l}</span></div>`).join('')}</div>
          <p class="tiny pass-foot">A Playpal stamps your passport when you play. Tap a stamp for your memories there, or an empty place to see who plays it.</p>
          <div class="acts-row">${u.trips.length ? '' : '<span class="small">No trip yet. Add one and we tell you when a Playpal opens your dates.</span>'}<button class="btn sm ${u.trips.length ? 'line' : 'sun'} on-dark" type="button" data-editprofile>${u.trips.length ? 'Edit your trips' : 'Add a trip'}</button><a class="btn sm line on-dark" href="#passport-${u.id}">Open your passport</a><a class="link small" href="#unlock">Vote for the next destination</a></div></div>
        <div class="panel"><h3>Played with Playcay</h3>${historyList(u.history, 'Your first session shows here, with a line from your Playpal. Playpals read this before they confirm you.', u.id)}</div>
        ${saved(u).length ? `<div class="panel"><h3>Want to go</h3><p class="small muted">We tell you when these open a date that fits your trip.</p><div class="rail">${saved(u).map(exp).filter(Boolean).map(expCard).join('')}</div></div>` : ''}
        <div class="panel"><h3>Matched to you</h3><div class="rail">${(matches.length ? matches : db.experiences.slice(0, 3)).map(expCard).join('')}</div></div>
        ${followingPanel(u)}
        ${inviteCard(u)}
      </div>
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel"><h3>How Playpals see you</h3><div class="pp-card"><div class="pp-face sm">${u.photo ? `<img src="${u.photo}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</div><div><b>${esc(u.name.split(' ')[0])}</b><span class="small muted">${Object.entries(u.sports).map(([k, l]) => SPORT[k].name + ' ' + lvlText(u, k, l)).join(' · ')}</span><span class="small muted">${(u.history || []).length} Playcay ${(u.history || []).length === 1 ? 'session' : 'sessions'}</span>${sBadge(u.strava)}</div>${u.strava ? `<a class="pp-mini" href="${esc(stravaHref(u.strava))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(u.name.split(' ')[0])} on Strava">${STRAVA_SVG}</a>` : ''}</div><p class="tiny muted">Your email and home city stay private until a Playpal confirms you.</p><div class="pp-meter"><div style="display:flex;justify-content:space-between"><b class="small">Profile ${pct}% complete</b></div><div class="meter"><i style="width:${pct}%"></i></div><p class="small muted">${pct < 100 ? `Add ${!u.photo ? 'a photo' : !u.strava ? 'your Strava link' : 'your home city'} to reach 100%. Playpals confirm complete profiles first. <button class="link small" type="button" data-editprofile>Edit profile</button>` : 'Complete. Playpals see everything they need.'}</p></div></div>
        <div class="panel"><h3>People you played with</h3>${playedWith(u).map(o => { const s1 = (o.history || []).find(x => (u.history || []).some(y => y.exp === x.exp && y.date === x.date)), nt = o.trips[0];
          return `<div class="pw">${face(o)}<div><a href="#player-${o.id}"><b>${esc(o.name)}</b></a><span class="tiny muted">${esc(exp(s1.exp).title)} · ${fmtDate(s1.date)}</span>${nt ? `<span class="small">Heading to ${FLAG[nt.country]}${nt.month ? ' · ' + new Date(nt.month + '-15').toLocaleDateString('en-US', { month: 'long' }) : ''}</span>` : ''}</div>
            <div class="acts-row"><button class="btn sm line" type="button" data-dm="${o.id}">Message</button><button class="btn sm line" type="button" data-crew="${o.id}">Plan a trip together</button></div></div>`; }).join('') || '<p class="small muted">After your first session, the people you played with show here. Message them and plan the next trip together.</p>'}</div>
        ${u.role === 'host' ? '' : (a => `<div class="panel"><h3>Play your own city</h3><p class="small muted">${a ? 'Your Playpal application is in. See where it stands.' : 'Know the best routes and courts at home? Take players along on your Saturday and get paid for it.'}</p><div class="acts-row">${a ? '<a class="btn sm line" href="#playpal-apply">See your application</a>' : '<a class="btn sm" href="#playpal-apply">Apply to be a Playpal</a><a class="link small" href="#become-playpal">How it works</a>'}</div></div>`)(db.hostApps.find(x => x.userId === u.id))}
      </div>
    </div>
  </div></div>${footer()}`;
}

/* ---------- Become a host + application ---------- */
function becomeHost() {
  return `<section class="hero fit"><div class="slides"><img class="on" src="img/campfire.jpg" alt=""></div><div class="wrap in"><p class="tagline">BE A PLAYPAL</p><h1 class="t-cover" style="max-width:13ch">Your weekend route is someone’s best day abroad.</h1><p class="lead">Set your dates, your group size and your route. Keep doing what you already do, with players who came a long way to join you.</p><div class="cta"><a class="btn sun" href="#playpal-apply">Apply to be a Playpal</a><a class="btn ghost" href="#playpal-lucia">Meet a Playpal</a></div></div></section>
  <section><div class="wrap">
    <div class="sec-head rv"><h2>How you become a Playpal</h2><p class="muted">About ten days from application to badge. We do the checks with you, not to you.</p></div>
    <div class="steps four">${[['Apply', '15 minutes: you, your sport, the route you’d share.'], ['Video call', '20 minutes with Playcay. References in your sport.'], ['Trial session', 'We join your route once, like a real player.'], ['Badge', 'You publish dates. Players request, you confirm.']].map(([a, b], i) => `<div class="step rv"><b>${i + 1}</b><h3>${a}</h3><p class="muted">${b}</p></div>`).join('')}</div>
  </div></section>
  <section class="paper"><div class="wrap trust">
    <div class="rv"><h2>You set the price. We show it as yours.</h2><p class="muted" style="margin:16px 0">Players see your price, and our service fee on its own line. Playcay takes 20% as a New Playpal and 16% at Top, and pays the tax on your share for you. Paid 3 days after each session, the next morning once you’re Trusted.</p><ul class="checks">${[['Just the sport', 'Your session, and your gear for hire if you like. Players find their own food and bed; you tell them where.'], ['Your ID is checked by a partner', 'We keep the pass/fail result, never the document.'], ['Players are matched to your level', 'You see their sports, levels and Strava link before you confirm.']].map(([a, b], i) => `<li><i>${i + 1}</i><div><b>${a}</b><br><span class="muted">${b}</span></div></li>`).join('')}</ul></div>
    <img class="rv" src="img/become-group.jpg" alt="A Playpal with players at the top of a hike" style="border-radius:var(--r-l);aspect-ratio:4/5;object-fit:cover">
  </div></section>
  <section class="sunband"><div class="wrap closing"><h2>Ready to take players along?</h2><a class="btn" href="#playpal-apply">Apply to be a Playpal</a></div></section>${footer()}`;
}
const APP_ART = ['img/hammock.jpg', 'img/mtb.jpg', 'img/app-ride.jpg', 'img/app-ready.jpg', 'img/app-safety.jpg'];
// Most sessions start early, before the heat; anything else goes in Other.
const DAY_NAME = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const START_TIMES = ['05:00', '05:30', '06:00', '06:30', '07:00', '07:30', '08:00'];
const APP_Q = ['Start with you.', 'Show us how you play.', 'The route you already love.', 'Help them arrive ready.', 'Safety first, then the fun.'];
let app = (() => { try { return JSON.parse(sessionStorage.getItem('pc.app')) || null; } catch { return null; } })() || appBlank();
function appBlank() { return { step: 0, name: '', city: '', country: 'VN', langs: '', phone: '', sport: '', proof: '', story: '', title: '', local: '', meet: '', km: '', up: '', max: '6', price: '', days: [], time: '06:00', pack: '', train: '', fuel: '', travel: '', firstaid: false, agree: false }; }
const keepApp = () => { try { sessionStorage.setItem('pc.app', JSON.stringify(app)); } catch {} };
function apply() {
  if (me() && app.owner !== me().id) { app = { ...appBlank(), owner: me().id }; keepApp(); }
  if (me() && !app.name && !app.city) { const u = me(), [c, k] = (u.home || '').split(/,\s*/); app.name = u.name; app.city = c || ''; if (['VN', 'MX', 'US'].includes(k)) app.country = k; }
  if (!me()) return gate('Make your profile first, then apply.', 'join', 'Create your profile', { after: 'playpal-apply', note: 'Two minutes, then you’re back here. Replies to your application go to your inbox.' });
  const mineApp = db.hostApps.find(x => x.userId === me().id);
  if (mineApp && !app.again) return appStatus(mineApp);
  const st = app.step, N = 5, f = (id, label, attrs = '', hint = '') => `<div class="field"><label for="a-${id}">${label}</label><input id="a-${id}" data-a="${id}" value="${esc(app[id])}" ${attrs}>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  let body = '';
  if (st === 0) body = `<h2>About you</h2>${f('name', 'Full name', 'autocomplete="name"')}<div class="two">${f('city', 'Town or city')}<div class="field"><label for="a-country">Country</label><select id="a-country" data-a="country">${Object.entries(FLAG).map(([k, l]) => `<option value="${k}" ${app.country === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>${f('langs', 'Languages you play in', 'placeholder="Vietnamese, English"')}${f('phone', 'Phone (WhatsApp or Zalo)', 'type="tel" autocomplete="tel"', 'Only Playcay sees this.')}`;
  if (st === 1) body = `<h2>Your sport</h2><div class="pick">${Object.entries(SPORT).map(([k, s]) => `<button type="button" data-asport="${k}" aria-pressed="${app.sport === k}"><img src="${s.img}" alt="">${s.name}</button>`).join('')}</div>${f('proof', 'Proof of level', 'placeholder="DUPR profile link, Strava link, race results"', 'Anything we can check. A link is best.')}<div class="field"><label for="a-story">How long, with whom, how often?</label><textarea id="a-story" data-a="story">${esc(app.story)}</textarea></div>`;
  if (st === 2) body = `<h2>Your experience</h2>${f('title', 'Give it a name', 'placeholder="The terrace path to Tả Van"')}${f('local', 'What makes it the local way?', 'placeholder="The path my family walks to market"')}${f('lvl', 'Level it suits', 'placeholder="H2, R3, C2 or 3.0–3.5"', 'Players see it on the page and you check it before you confirm.')}${f('meet', 'Meeting point', 'placeholder="Tả Van bridge, by the café"')}${app.sport !== 'pickleball' ? `<div class="two">${f('km', 'Distance (km)', 'inputmode="decimal"')}${f('up', 'Climb (m)', 'inputmode="numeric"')}</div>${builderHtml()}` : ''}<div class="two">${f('max', 'Players per session', 'inputmode="numeric"')}${f('price', 'Your price per person (USD)', 'inputmode="numeric"')}</div><p class="small muted" id="takehome" style="margin:-6px 0 14px">${takeHome()}</p><div class="field"><span class="lab" id="days-l">Days you usually go</span><div class="days" role="group" aria-labelledby="days-l">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<button type="button" data-day="${d}" aria-pressed="${app.days.includes(d)}" aria-label="${d}">${d.slice(0, 2)}</button>`).join('')}</div><span class="hint">${app.days.length ? `Every ${new Intl.ListFormat('en', { type: 'conjunction' }).format(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].filter(d => app.days.includes(d)).map(d => DAY_NAME[d]))}. You open exact dates later in your planner.` : 'Pick one or more. You open exact dates later in your planner.'}</span></div>
    <div class="field"><span class="lab" id="time-l">Start time</span><div class="times" role="group" aria-labelledby="time-l">${START_TIMES.map(t => `<button type="button" data-time="${t}" aria-pressed="${app.time === t}">${t}</button>`).join('')}<button type="button" data-time="other" aria-pressed="${!START_TIMES.includes(app.time)}">Other</button></div>${START_TIMES.includes(app.time) ? '' : `<input id="a-time" data-a="time" type="time" value="${esc(app.time)}" aria-label="Other start time" style="margin-top:10px">`}</div>`;
  if (st === 3) { app.prep ||= newPrep(app.sport, app); body = `<h2>Get your players ready</h2><p class="muted">Players get this the day they book, and a reminder the week before. You can change it any time from your dashboard.</p>${prepEditor(app.prep, app.sport)}`; }
  if (st === 4) body = `<h2>Safety and agreement</h2>${app.country === 'US' ? `<p class="panel small">US Playpals add a W-9 with our payment provider before the first payout; Playcay never stores the number. Nothing is withheld with it on file, and above the federal threshold the provider sends you a 1099-K.</p>` : ''}${app.country === 'MX' ? `<div class="field"><label for="a-rfc">Your RFC (registered with SAT)</label><input id="a-rfc" data-a="rfc" value="${esc(app.rfc || '')}" autocomplete="off" placeholder="13 characters"><span class="hint">Add it before your first payout. With an RFC the law has us withhold 10.5% (ISR 2.5%, IVA 8%); without one, 36%. On a $40 session as a New Playpal: you receive $27.80 with an RFC, $17.60 without.</span></div>` : ''}
    <div class="panel"><b>ID check</b><p class="small">After you submit, you get a link from our verification partner to scan your ID and take a selfie. Playcay keeps the result, never the document.</p></div>
    <label class="addon"><input type="checkbox" data-ab="firstaid" ${app.firstaid ? 'checked' : ''}><span><b>I hold a first-aid certificate</b><br><span class="small muted">Required for hiking, running and cycling. No certificate yet? We point you to a one-day course.</span></span><span></span></label>
    <label class="addon"><input type="checkbox" data-ab="agree" ${app.agree ? 'checked' : ''}><span><b>I agree to the Playpal standards</b><br><span class="small muted">I play along and share my route. I don’t run tours or carry players’ money. I cancel for weather. I don’t cancel a small group myself: under my minimum 48 hours before, Playcay moves or refunds players.</span></span><span></span></label>`;
  const ok = [app.name.trim() && app.city.trim(), app.sport && app.story.trim(), app.title.trim() && +app.price >= MIN_PRICE, true, app.agree][st];
  return `<div class="wiz"><div class="art">${artImg(APP_ART[st])}<blockquote>${APP_Q[st]}</blockquote></div>
    <form class="form" id="appForm" novalidate><div class="prog">${Array.from({ length: N }, (_, i) => `<i class="${i < st ? 'done' : i === st ? 'now' : ''}"></i>`).join('')}</div>${body}
      <div class="wiz-nav">${st ? '<button class="link" type="button" data-back>Back</button>' : '<a class="link" href="#become-playpal">Cancel</a>'}<button class="btn ${st === 4 ? 'sun' : ''}" type="submit" ${ok ? '' : 'disabled'}>${st === 4 ? 'Submit application' : 'Continue'}</button></div></form></div>`;
}
function appStatus(a = { status: 'submitted' }) {
  const stage = { submitted: 0, in_review: 1, needs_info: 1, approved: 3, rejected: 1 }[a.status];
  return `<div class="page"><div class="wrap" style="max-width:760px">
    <img src="brand/playcay-mark.svg" alt="" style="width:80px;margin-bottom:18px"><h1 class="t-page">${a.status === 'approved' ? 'You’re a Playpal.' : a.status === 'rejected' ? 'Not this time.' : a.status === 'needs_info' ? 'One more thing.' : 'Application sent.'}</h1>
    <p class="muted" style="margin:14px 0 28px">${a.status === 'approved' ? 'Your badge is live. Add your first dates.' : a.status === 'rejected' ? 'Thanks for applying. We can’t give a badge for this route yet: ' + esc(a.note || 'this route needs more players coming through first.') + ' You can apply again in 3 months.' : a.status === 'needs_info' ? 'We need one more thing from you: ' + esc(a.note || '') : 'We reply within 3 working days. Watch for the ID-check link in your inbox.'}</p>
    <div class="panel">${a.status === 'rejected' ? '<div class="row"><span><b>Submitted</b></span><span class="status ok">Done</span></div><div class="row"><span><b>Reviewed</b></span><span class="status">Not this time</span></div>' : ['Submitted', 'ID check and video call', 'Trial session', 'Badge and first dates'].map((s, i) => `<div class="row"><span><b>${s}</b></span><span class="status ${i < stage ? 'ok' : i === stage ? 'wait' : ''}">${i < stage ? 'Done' : i === stage ? (a.status === 'needs_info' ? 'Needs info' : 'Now') : 'Next'}</span></div>`).join('')}</div>
    ${['submitted', 'in_review'].includes(a.status) ? '<p class="small muted" style="margin-top:18px">Prototype: switch to “Playcay team” below to review this application.</p>' : ''}
    ${a.status === 'approved' ? '<a class="btn sun" href="#playpal-dash">Your dashboard</a>'
      : a.status === 'needs_info' ? `<form class="form" id="appReply" style="margin-top:22px"><div class="field"><label for="a-reply">Your answer</label><textarea id="a-reply" rows="3" required placeholder="A link to the certificate, or a few words"></textarea><span class="hint">It goes to the Playcay team with your application.</span></div><button class="btn sun" type="submit">Send</button></form>`
      : a.status === 'rejected' ? '<a class="btn" href="#explore">See experiences</a>' : '<button class="link" type="button" data-newapp>Start another application</button>'}
  </div></div>`;
}

/* ---------- Host dashboard ---------- */
function hostDash() {
  const u = me(); const h = u?.hostId && host(u.hostId);
  if (!h) return gate('This page is for Playpals.', 'become-playpal', 'Become a Playpal');
  const mine = db.experiences.filter(e => e.hostId === h.id);
  const reqs = db.requests.filter(r => mine.some(e => e.id === r.expId) && r.status !== 'cancelled');
  const paid = reqs.filter(r => ['confirmed', 'done'].includes(r.status)).map(r => payout(h, r));
  const earned = paid.reduce((n, p) => n + p.net, 0);
  return `<div class="page"><div class="wrap">
    <div class="page-head"><div class="host-line"><img class="face" src="${h.photo}" alt="" style="width:64px;height:64px"><div><h1 class="vname t-page">Hi ${esc(h.name.split(' ')[0])}${badge()}</h1></div></div><div class="acts-row"><button class="btn sun" type="button" data-addslot>Plan dates</button><button class="btn line" type="button" data-newpost>New post</button></div></div>
    <div class="kpis">${[[reqs.filter(r => r.status === 'requested').length, 'Requests to answer'], [mine.reduce((n, e) => n + e.slots.filter(s => s[0] >= '2027-01-01').length, 0), 'Open dates'], [usd(earned), 'You receive'], [h.rating, 'Player rating']].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
    <div class="dash">
      <div style="display:grid;gap:22px;align-content:start"><div class="panel"><h3>Requests</h3>${reqs.length ? reqs.map(r => { const e = exp(r.expId), p = db.users.find(x => x.id === r.userId); return `<div class="row" style="flex-wrap:wrap"><div><a href="#player-${p?.id}"><b>${esc(p?.name.split(' ')[0] || 'Player')}</b></a> · ${esc(e.title)}<br>${facts([fmtDate(e.slots[r.slot][0]), ...Object.entries(p?.sports || {}).map(([k, l]) => SPORT[k].name + ' ' + lvlText(p, k, l)), plural((p?.history || []).length, 'Playcay session'), p?.strava ? `<a class="strava-a" href="${esc(stravaHref(p.strava))}" target="_blank" rel="noopener noreferrer">Strava${p.strava.verified ? ' ✓' : ''} ↗</a>` : '', r.addons.length ? '+ ' + r.addons.join(', ') : ''])}</div>${r.status === 'requested' ? `<div class="acts-row"><button class="btn sm" type="button" data-rq="${r.id}" data-to="confirmed">Confirm</button><button class="btn sm line" type="button" data-rq="${r.id}" data-to="declined">Suggest another date</button></div>` : r.status === 'confirmed' ? `<button class="btn sm" type="button" data-hostreview="${r.id}">Mark played and review</button>` : `<span class="status ${r.status === 'done' ? 'ok' : 'no'}">${r.status === 'done' ? 'Played' : 'Date suggested'}</span>`}</div>`; }).join('') : '<p class="muted">No requests yet. Players see your dates in Experiences; more open dates mean more requests.</p><button class="btn sm line" type="button" data-addslot>Plan dates</button>'}</div><div class="panel"><h3>Your dates</h3>${mine.map(e => `<div><div class="row"><b>${esc(e.title)}</b><span class="acts-row" style="margin:0"><button class="btn sm line" type="button" data-editprep="${e.id}">Get ready notes</button><button class="btn sm line" type="button" data-addclip="${e.id}">Add a clip</button></span></div>${e.slots.map(s => `<div class="row"><span class="small">${fmtDate(s[0])} · ${s[1]}</span><span class="small"><b>${s[3]}</b> of ${s[2]} booked</span></div>`).join('')}</div>`).join('')}</div></div>
      <div style="display:grid;gap:22px;align-content:start">${tierCard(h)}${payoutPanel(paid)}<div class="panel"><h3>Session chats</h3>${threadList(me(), 'Confirm a player and a chat for that date opens here.')}</div><div class="panel"><h3>Your Strava</h3>${stravaPanel(h.strava, 'host')}</div></div>
    </div>
  </div></div>${footer()}`;
}
function slotDrawer() {
  const mine = db.experiences.filter(e => e.hostId === me().hostId);
  openDrawer(`<h2>Plan dates</h2>
    <form id="slotForm" style="display:grid;gap:16px">
      <div class="field"><label for="s-e">Experience</label><select id="s-e">${mine.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('')}</select></div>
      <div id="demand">${demandBox(mine[0])}</div>
      <div class="two"><div class="field"><label for="s-d">Date</label><input id="s-d" type="date" min="2027-01-01" required value="2027-02-20"></div><div class="field"><label for="s-t">Start</label><input id="s-t" type="time" value="07:00" required></div></div>
      <div class="two"><div class="field"><label for="s-r">Repeat</label><select id="s-r"><option value="1">Just this date</option><option value="4">Same day, 4 weeks</option><option value="8">Same day, 8 weeks</option></select></div><div class="field"><label for="s-m">Meeting point</label><input id="s-m" value="Tả Van bridge"></div></div>
      <div class="two"><div class="field"><label for="s-c">Players max</label><input id="s-c" type="number" min="1" max="12" value="6" required></div><div class="field"><label for="s-n">Runs from</label><input id="s-n" type="number" min="1" max="12" value="3" required></div></div>
      <p class="hint" id="s-why">Under 3 players ${MIN_PLAYERS_HOURS} hours before, players are moved for free or refunded. You decide nothing at 5 am.</p>
      <p class="small" id="s-prev" aria-live="polite"><b>${planPreview() || ''}</b></p>
      <div class="field"><span class="lab">Route for this date</span><input type="file" accept=".gpx" aria-label="Upload GPX"><span class="hint">Leave empty to reuse the experience’s route.</span></div>
      <div class="acts-row"><button class="btn sun" type="submit">Publish</button><button class="btn line" type="button" data-close>Cancel</button></div>
    </form>`);
}

/* ---------- Admin console ---------- */
let atab = 'overview';
function admin() {
  if (db.session.as !== 'admin') return gate('The team console is for Playcay staff.', 'home', 'Back home', { team: true });
  const pending = db.hostApps.filter(a => !['approved', 'rejected'].includes(a.status));
  const tabs = [['overview', 'Overview'], ['apps', 'Playpal applications', pending.length], ['requests', 'Requests', db.requests.filter(r => r.status === 'requested').length], ['players', 'Players'], ['experiences', 'Experiences'], ['interest', 'Interest']];
  let body = '';
  const totI = Object.values(db.interests).reduce((n, c) => n + c.VN + c.MX, 0);
  if (atab === 'overview') body = `<h1 class="t-page">Good morning</h1><p class="muted">Example numbers.</p>
    <div class="kpis">${[[db.users.length + 1240, 'Player profiles'], [totI.toLocaleString(), 'Interest sign-ups'], [db.hosts.length, 'Badged Playpals'], [pending.length, 'Applications waiting']].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
    <h2 class="sec-t">Playpal pipeline</h2><div class="funnel">${[['Applied', 46], ['ID passed', 31], ['Call done', 22], ['Trial done', 12], ['Badged', db.hosts.length]].map(([l, n]) => `<div><b>${n}</b>${l}</div>`).join('')}</div>
    <h2 class="sec-t">Where players want Playpals</h2>${interestBars()}`;
  if (atab === 'apps') body = `<h1 class="t-page">Playpal applications</h1><p class="muted" style="margin-bottom:18px">Open one to run the checks. The badge unlocks only when every required check is ticked.</p>
    <table class="stack"><thead><tr><th>Applicant</th><th>Sport</th><th>Place</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${db.hostApps.map(a => `<tr class="click" data-app="${a.id}" tabindex="0"><td><div class="host-line"><img class="face" src="${a.photo}" alt="">${esc(a.name)}</div></td><td>${SPORT[a.sport].name}</td><td>${esc(a.city)}, ${a.country}</td><td>${a.submitted}</td><td><span class="status ${{ approved: 'ok', rejected: 'no', needs_info: 'no' }[a.status] || 'wait'}">${{ submitted: 'New', in_review: 'In review', needs_info: 'Needs info', approved: 'Badged', rejected: 'Declined' }[a.status]}</span></td></tr>`).join('')}</tbody></table>`;
  if (atab === 'requests') body = `<h1 class="t-page">Requests</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Player</th><th>Experience</th><th>Date</th><th>Status</th></tr></thead><tbody>${db.requests.map(r => { const e = exp(r.expId), p = db.users.find(x => x.id === r.userId); return `<tr><td>${esc(p?.name || '')}</td><td>${esc(e.title)} · ${esc(host(e.hostId).name)}</td><td>${fmtDate(e.slots[r.slot][0])}</td><td><span class="status ${r.status === 'requested' ? 'wait' : r.status === 'declined' ? 'no' : 'ok'}">${r.status}</span></td></tr>`; }).join('')}</tbody></table>`;
  if (atab === 'players') body = `<h1 class="t-page">Players</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Name</th><th>Sports and levels</th><th>Trips</th><th>Strava</th><th>Joined</th></tr></thead><tbody>${db.users.filter(u => u.role === 'player').map(u => `<tr><td>${esc(u.name)}<br><span class="tiny muted">${esc(u.home)}</span></td><td>${Object.entries(u.sports).map(([k, l]) => SPORT[k].name + ' ' + esc(l.split(' ·')[0])).join(', ')}</td><td>${u.trips.map(t => t.country + (t.month ? ' ' + t.month : '')).join(', ')}</td><td>${u.strava ? `<a class="strava-a" href="${esc(stravaHref(u.strava))}" target="_blank" rel="noopener noreferrer">${u.strava.verified ? 'Verified' : 'Linked'} ↗</a>` : '—'}</td><td>${u.joined}</td></tr>`).join('')}</tbody></table>`;
  if (atab === 'experiences') body = `<h1 class="t-page">Experiences</h1><table class="stack" style="margin-top:18px"><thead><tr><th>Experience</th><th>Playpal</th><th>Gear for hire</th><th>Dates</th></tr></thead><tbody>${db.experiences.map(e => `<tr><td><a href="#exp-${e.id}">${esc(e.title)}</a></td><td>${esc(host(e.hostId).name)}</td><td>${e.addons.map(a => `${esc(a.label)} ${money(a.price)}`).join('<br>')}</td><td>${e.slots.length}</td></tr>`).join('')}</tbody></table>`;
  if (atab === 'interest') body = `<h1 class="t-page">Interest</h1><p class="muted" style="margin-bottom:18px">Decides where we recruit Playpals next.</p>${interestBars()}<h2 class="sec-t">Waitlists</h2><div class="hbars">${db.unlocks.map(x => `<div class="b"><span>${esc(x.city)}</span><div><i class="sun" style="width:${x.have / x.need * 100}%"></i></div><span>${x.have}/${x.need}</span></div>`).join('')}</div>`;
  return `<div class="admin"><aside><a class="logo" href="#home" style="padding:4px 10px 18px"><img src="brand/playcay-mark-light.svg" alt="" style="height:34px"><img class="word" src="brand/playcay-wordmark-light.svg" alt="Playcay" style="height:22px"></a>${tabs.map(([k, l, n]) => `<button type="button" data-tab="${k}" aria-current="${atab === k}">${l}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}<button type="button" data-reset style="margin-top:auto;opacity:.7">Reset demo data</button></aside><main>${body}</main></div>`;
}
function interestBars() {
  const max = Math.max(...Object.values(db.interests).flatMap(c => Object.keys(FLAG).map(cc => c[cc] || 0)));
  return `<div class="hbars">${Object.entries(db.interests).flatMap(([k, c]) => [['US', 'United States'], ['VN', 'Vietnam'], ['MX', 'Mexico']].map(([cc, l]) => `<div class="b"><span>${SPORT[k].name} · ${cc}</span><div><i class="${cc === 'MX' ? 'sun' : ''}" style="width:${c[cc] / max * 100}%"></i></div><span>${c[cc]}</span></div>`)).join('')}</div>`;
}
const REQUIRED = [['id', 'ID check passed (partner result)'], ['refs', 'Two references called'], ['call', 'Video call done'], ['trial', 'Trial session done with the team'], ['firstaid', 'First-aid certificate seen']];
function appDrawer(id) {
  const a = db.hostApps.find(x => x.id === id);
  const need = REQUIRED.filter(([k]) => k !== 'firstaid' || a.sport !== 'pickleball');
  const ready = need.every(([k]) => a.checks[k]);
  openDrawer(`<div class="host-line"><img class="face" src="${a.photo}" alt="" style="width:64px;height:64px"><div><h2>${esc(a.name)}</h2><span class="muted">${SPORT[a.sport].name} · ${esc(a.city)}, ${FLAG[a.country]} · applied ${a.submitted}</span></div></div>
    <p>${esc(a.story)}</p>
    <div class="panel" style="background:var(--cream)"><b>${esc(a.exp.title)}</b><span class="small muted">${a.exp.km ? a.exp.km + ' km · ' + a.exp.up + ' m up · ' : ''}${a.exp.max} players · $${a.exp.price} per person</span></div>
    <div class="checklist">${need.map(([k, l]) => `<label><input type="checkbox" data-chk="${k}" ${a.checks[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    ${a.exp.lvl ? `<p class="small"><b>Level it suits:</b> ${esc(a.exp.lvl)}</p>` : ''}
    ${a.prep ? `<div class="panel prep" style="background:var(--cream)"><b>Get ready</b><div class="prep-row"><b>Bring</b><p class="small">${a.prep.pack.length ? a.prep.pack.map(esc).join(', ') : 'Nothing special'}</p></div>${prepRows(a)}</div>` : ''}
    ${a.note ? `<p class="small"><b>Our note:</b> ${esc(a.note)}</p>` : ''}${a.reply ? `<p class="small"><b>Their answer:</b> ${esc(a.reply)}</p>` : ''}
    <div class="acts-row"><button class="btn sun" type="button" data-decide="approved" ${ready ? '' : 'disabled'}>Approve and give badge</button><button class="btn line" type="button" data-decide="needs_info">Ask for more</button><button class="link" type="button" data-decide="rejected">Decline</button></div>
    <p class="tiny muted">${ready ? 'All required checks done.' : 'The badge unlocks when every required check is ticked.'}</p>`);
  $('#drawer').dataset.app = id;
}

/* ---------- Brand guideline ---------- */
function brand() {
  const sw = [['Ink', '#0E0E0C', 'The arch, text, dark sections'], ['Sun', '#FFB800', 'The sole. Buttons and one highlight per screen; ink text on it (11:1)'], ['Bone', '#F4F2ED', 'Light page ground'], ['White', '#FFFFFF', 'Cards and inputs'], ['Gold', '#7A5600', 'Small text accents on bone (6.6:1)']];
  return `<div class="page"><div class="wrap">
    <p class="tagline" style="color:var(--clay)">BRAND GUIDELINE · V1</p><h1 class="t-cover" style="max-width:12ch">Playcay, the doorway to new teammates.</h1>
    <p class="muted" style="max-width:38em;margin:18px 0 40px">The mark is a P drawn as a doorway, with a shoe sole stepping through it. Travel, play, belong.</p>
    <h2 style="margin-bottom:16px">Logo</h2>
    <div class="logo-tiles"><div style="background:var(--cream)"><img src="brand/playcay-mark.svg" alt="Playcay mark on cream"></div><div style="background:var(--night)"><img src="brand/playcay-mark-light.svg" alt="Playcay mark on dark"></div><div style="background:var(--sun)"><img class="tile" src="brand/playcay-icon.svg" alt="Playcay app icon on sun"></div>
      <div style="background:var(--paper);grid-column:span 2"><img src="brand/playcay-wordmark.svg" alt="Playcay wordmark" style="max-height:80px"></div><div style="background:var(--ink)"><img src="brand/playcay-wordmark-light.svg" alt="Playcay wordmark on dark" style="max-height:60px"></div></div>
    <p class="small muted" style="margin:12px 0 44px">Clear space: the height of the sole on every side. Smallest size: 24 px for the mark, 80 px wide for the wordmark. On photos, use the light version over the darker part of the image. The colours never change: the doorway is ink or bone, the sole is always sun. So the logo never sits straight on sun; on sun, use the app icon tile.</p>
    <h2 style="margin-bottom:16px">Colour</h2>
    <div class="swatches">${sw.map(([n, h, r]) => `<div class="sw"><div style="background:${h};${h === '#FFFFFF' || h === '#F4F2ED' ? 'box-shadow:inset 0 0 0 1px var(--line)' : ''}"></div><p><b>${n}</b>${h}<br><span class="muted">${r}</span></p></div>`).join('')}</div>
    <p class="small muted" style="margin:12px 0 44px">v2: the mark and wordmark are redrawn as vector SVG (one stroke weight, clean curves, any size), and the sole is brightened from mustard #DB9C02 to sun #FFB800 so the mark pops on dark and on photos; cream and rust are gone, light pages use a cool bone. Sun carries ink text only, never white.</p>
    <h2 style="margin-bottom:16px">Type</h2>
    <div class="dodont" style="margin-bottom:44px"><div><p class="tiny muted">Display · Archivo 800, width 112–125</p><p style="font:800 58px/.9 var(--display);font-stretch:118%;text-transform:uppercase">Hike like a local.</p><p class="small muted" style="margin-top:10px">Wide and athletic, set tight. Uppercase for the biggest lines only.</p></div><div><p class="tiny muted">Text · Inter 400/600</p><p style="font-size:20px">Join a verified local on the trail, road or court they’d be on anyway.</p><p class="small muted" style="margin-top:10px">Everything else. Body 17 px, never below 13 px.</p></div></div>
    <h2 style="margin-bottom:16px">Voice and photos</h2>
    <div class="dodont"><div><b>Do</b><ul class="small"><li>Real places and times: “Hoàn Kiếm at 5:30”, “Mã Pí Lèng”.</li><li>Units players use: DUPR, km, m up, 5K time.</li><li>People in motion, outdoors, morning light.</li><li>“Playpal”, “player”, “teammate”.</li></ul></div><div><b>Don’t</b><ul class="small"><li>“Tour”, “guide”, “package”, “bucket list”.</li><li>Stock smiles at a desk, staged high fives.</li><li>Yellow text, yellow on white, the mark stretched or recoloured.</li><li>Claims we can’t prove (“best”, “#1”).</li></ul></div></div>
  </div></div>${footer()}`;
}

/* ---------- Misc ---------- */
// A page someone can't use yet: what it is, how long the way in takes, and two ways out.
function gate(msg, to, label, o = {}) {
  const note = o.note || (o.team ? 'Prototype: choose “Playcay team” in the bar at the bottom.' : to === 'join' ? 'Making a profile takes two minutes.' : to === 'become-playpal' ? 'Applying takes 15 minutes, then about ten days of checks with us.' : '');
  return `<div class="page"><div class="wrap empty" style="margin-top:40px"><img src="brand/playcay-mark.svg" alt="" style="width:72px"><h2>${msg}</h2>${note ? `<p class="muted">${note}</p>` : ''}<div class="acts-row" style="justify-content:center"><a class="btn sun" href="#${to}"${o.after ? ` data-after="${o.after}"` : ''}>${label}</a>${to === 'explore' ? '<a class="btn line" href="#home">Go home</a>' : '<a class="btn line" href="#explore">See experiences</a>'}</div></div></div>${footer()}`;
}
const notFound = () => `<div class="page"><div class="wrap empty" style="margin-top:40px"><img src="brand/playcay-mark.svg" alt="" style="width:72px"><h2>That page moved or never existed.</h2><p class="muted">Nothing is lost. Pick up from the experiences or go home.</p><div class="acts-row" style="justify-content:center"><a class="btn sun" href="#explore">See experiences</a><a class="btn line" href="#home">Go home</a></div></div></div>${footer()}`;
function openDrawer(html) { const d = $('#drawer'); d.innerHTML = `<button class="link" type="button" data-close style="justify-self:end">Close</button>` + html; d.classList.add('on'); $('#scrim').classList.add('on'); d.scrollTop = 0; d.querySelector('input,button:not([data-close])')?.focus({ preventScroll: true }); }
function closeDrawer() { if (prepEdit) prepKept = prepEdit; prepEdit = null; $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); }

/* ---------- Router ---------- */
function render() {
  const r = (location.hash || '#home').slice(1);
  // Links shared before 2026-12-18 used host routes (D033): send them to the Playpal page.
  const moved = r === 'become-host' ? 'become-playpal' : r.startsWith('host-') ? 'playpal-' + r.slice(5) : null;
  if (moved) return location.replace('#' + moved);
  const overHero = r === 'home' || r === 'become-playpal' || r.startsWith('exp-') || (r.startsWith('playpal-') && !['playpal-apply', 'playpal-dash'].includes(r));
  window.Motion?.unmount();
  bar.style.display = r === 'admin' ? 'none' : '';
  if (bar.classList.contains('open')) setMenu(false);
  renderBar(r); renderTrail(r); setOver(overHero && scrollY < 40); if (overHero) requestAnimationFrame(() => setOver(overStill()));
  if (!r.startsWith('exp-')) pick = { slot: null, addons: [] };
  if (openOn?.r === r) { pick = { slot: openOn.slot, addons: openOn.addons || [], note: openOn.note }; }
  if (r !== 'me' && db.session.fresh) { delete db.session.fresh; save(); }
  view.innerHTML = r === 'home' ? home() : r === 'explore' ? explore() : r === 'unlock' ? unlock() : r.startsWith('exp-') ? expView(r.slice(4)) : r.startsWith('playpal-') && !['playpal-apply', 'playpal-dash'].includes(r) ? hostView(r.slice(8)) : r.startsWith('player-') ? playerView(r.slice(7)) : r === 'inbox' ? inboxView() : r === 'updates' ? updatesView() : r.startsWith('trip-') ? tripView(r.slice(5)) : r.startsWith('chat-') ? chatView(r.slice(5)) : r === 'join' ? join() : r === 'me' ? meView() : r === 'become-playpal' ? becomeHost() : r === 'playpal-apply' ? apply() : r === 'playpal-dash' ? hostDash() : r === 'admin' ? admin() : r === 'brand' ? brand() : r.startsWith('post-') ? postView(r.slice(5)) : r.startsWith('place-') ? placeView(r.slice(6)) : r.startsWith('passport-') ? passportView(r.slice(9)) : notFound();
  if (r === 'inbox' || r === 'updates' || r.startsWith('chat-')) renderBar(r); // reading marks things seen, so the count updates after the page
  if (r.startsWith('exp-')) { const s = $('#sum'); if (s) s.innerHTML = sumHtml(exp(r.slice(4))); }
  document.body.classList.toggle('has-sticky', r.startsWith('exp-'));
  watchClips(); mountMaps(); mountBuilder();
  const bk = $('#book') || [...document.querySelectorAll('.hp-side-m .panel.dark, .hp-side .panel.dark')].find(x => x.offsetParent), sc = $('.sticky-cta'); if (bk && sc) new IntersectionObserver(([en]) => sc.classList.toggle('off', en.isIntersecting), { threshold: .2 }).observe(bk);
  // instant: html has smooth scrolling, and a smooth jump to the top got cut short by the new page's scroll triggers
  if (render.last !== r) { scrollTo({ top: 0, behavior: 'instant' }); render.last = r; }
  if (r !== 'join' && !me()) sessionStorage.removeItem('pc.after');
  if (pendingTap?.r === r) { const s = pendingTap.sel; pendingTap = null; setTimeout(() => { const el = $(s); el?.scrollIntoView({ block: 'center' }); el?.click(); }, 450); }
  if (openOn?.r === r) { const bk = openOn.book && $('#book'); openOn = null; if (bk) requestAnimationFrame(() => scrollTo({ top: bk.getBoundingClientRect().top + scrollY - bar.offsetHeight - 12, behavior: 'instant' })); }
  const key = r === 'join' ? 'join' + draft.step : r === 'playpal-apply' ? 'app' + app.step + (app.sent || '') : r;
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
addEventListener('hashchange', () => { closeDrawer(); window.Motion ? Motion.wipe(render) : render(); });
document.addEventListener('input', e => { if (e.target.dataset.pe) { curPrep()[e.target.dataset.pe] = e.target.value; if (!prepEdit) keepApp(); return; } if (e.target.id === 'inv-q') inviteDrawer(invCtx.eid, e.target.value, invCtx.lock); });
addEventListener('scroll', walk, { passive: true });
function walk() {
  const w = $('#walk'), max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, scrollY / max) : 0;
  w.classList.toggle('on', scrollY > 40); w.firstElementChild.style.width = p * 100 + '%'; w.lastElementChild.style.left = `calc(${p * 100}% + ${p < .03 ? 11 : 0}px)`;
}
// The bar stays clear over a photo only while nothing readable sits under it: it fills in as the host's face or the
// experience chips reach it, so text never runs under the logo.
const overStill = () => { const el = $('.hp-face, .exp-hero .chip, .hero .in > :first-child, .door .in > :first-child'); return el ? el.getBoundingClientRect().top > bar.offsetHeight + 12 : scrollY < Math.min(innerHeight * .7, 500); };
addEventListener('scroll', () => { const r = (location.hash || '#home').slice(1); if (r === 'home' || r === 'become-playpal' || r.startsWith('exp-') || (r.startsWith('playpal-') && !['playpal-apply', 'playpal-dash'].includes(r))) setOver(overStill()); }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pk-new') { e.preventDefault(); return $('[data-pkadd]').click(); } if (e.key === 'Escape') { closeDrawer(); if (bar.classList.contains('open')) $('.menu-btn', bar)?.click(); } });

// The host badge opens in place, even inside a link card, so capture it before the link does.
const openBadge = b => { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); };
document.addEventListener('click', e => { const b = e.target.closest('[data-badge]'); if (!b) return; e.preventDefault(); e.stopPropagation(); openBadge(b); }, true);
document.addEventListener('keydown', e => { const b = e.target.closest?.('[data-badge]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBadge(b); } });
document.addEventListener('click', e => {
  if (!e.target.closest('#demo')) $('#demo')?.classList.remove('open');
  const t = e.target.closest('button, a, tr[data-app], label'); if (!t) return;
  const d = t.dataset, r = (location.hash || '#home').slice(1);
  if (t.matches('[data-ci]')) { const l = $('#po-ci'), open = l.hidden; l.hidden = !open; t.setAttribute('aria-expanded', open); if (open) (l.querySelector('[aria-checked=true]') || l.querySelector('button')).focus(); return; }
  if (d.cipick != null) { $('#po-c').value = d.cipick; $$('#po-ci [role=radio]').forEach(b => b.setAttribute('aria-checked', b === t)); const n = $('.ci-now'); n.querySelector('span').textContent = short(t.getAttribute('aria-label')); $('#po-ci').hidden = true; n.setAttribute('aria-expanded', 'false'); n.focus(); return; }
  const tapSel = () => { const [k, v] = Object.entries(d)[0] || []; return k ? `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${v}"]` : null; };
  if (d.date && t.matches('a[href^="#exp-"]')) openOn = { r: t.getAttribute('href').slice(1), slot: +d.date, book: true }; // a date link opens on its date
  if (d.after) sessionStorage.setItem('pc.after', JSON.stringify({ r: d.after })); // sign-up returns here
  if (t.matches('.menu-btn')) { setMenu(!bar.classList.contains('open')); return; }
  if (t.closest('#trail a') && bar.classList.contains('open')) setMenu(false);
  if (t.matches('a[href^="#"]') && t.getAttribute('href') === '#' + r) scrollTo({ top: 0, behavior: 'instant' }); // a link to this page goes back to its top
  if (t.closest('#demo') && matchMedia('(max-width: 700px)').matches && !$('#demo').classList.contains('open')) { $('#demo').classList.add('open'); return; }
  if (t.matches('.demo-k')) { $('#demo').classList.toggle('open'); return; }
  if (d.role) { $('#demo').classList.remove('open'); return setRole(d.role); }
  if (d.country) { filt.country = d.country; }
  if (t.matches('.sport[data-sport]') && !me()) { draft.sports = [d.sport]; draft.step = 0; keepDraft(); }
  if (d.f) { filt[d.f] = d.v; return render(); }
  if (t.matches('[data-clear]')) { Object.assign(filt, { sport: 'all', country: 'all', month: 'all', q: '' }); return render(); }
  if (d.want) { const u = me(); if (!u) { toast('Make your profile first, then add your name.'); sessionStorage.setItem('pc.after', JSON.stringify({ r, tap: tapSel() })); location.hash = 'join'; return; } (u.unlocks ||= []).push(d.want); save(); toast('You’re on the list. We email you when it opens.'); return render(); }
  if (d.share || t.matches('[data-invite]')) { navigator.clipboard?.writeText('https://playcay.co/join?ref=' + (db.session.me || 'demo')).catch(() => {}); return toast(d.share ? 'Link copied. Each friend who joins with it moves this place one closer, and you both get first pick of dates.' : 'Invite link copied: playcay.co/join?ref=…'); }
  // experience booking
  if (t.matches('[data-invdate]')) {
    if (!me()) { sessionStorage.setItem('pc.after', JSON.stringify({ r, slot: pick.slot ?? 0, note: 'Profile made. Now invite your friend.' })); toast('Make your profile to invite friends. Two minutes, then you’re back here.'); location.hash = 'join'; return; }
    const m = db.requests.find(x => x.expId === r.slice(4) && x.userId === me().id && !['declined', 'cancelled'].includes(x.status));
    return inviteDrawer(r.slice(4), '', m ? m.slot : null);
  }
  if (d.cancelrq) {
    const q = db.requests.find(x => x.id === d.cancelrq), e2 = exp(q.expId), paid = q.status === 'confirmed';
    return openDrawer(`<h2>Cancel your seat?</h2><p class="muted" style="margin:0">${esc(e2.title)}, ${fmtDate(e2.slots[q.slot][0])} · ${e2.slots[q.slot][1]}. ${paid ? refundLine(e2.slots[q.slot]) : 'Nothing was charged yet.'} ${esc(host(e2.hostId).name)} is told, and the seat opens for someone else.</p>
      <div class="acts-row"><button class="btn" type="button" data-cancelgo="${q.id}">Cancel my seat</button><button class="btn line" type="button" data-close>Keep my seat</button></div>`);
  }
  if (d.cancelgo) {
    const q = db.requests.find(x => x.id === d.cancelgo), e2 = exp(q.expId), h2 = host(e2.hostId), paid = q.status === 'confirmed';
    closeDrawer();
    if (paid) e2.slots[q.slot][3] = Math.max(0, e2.slots[q.slot][3] - 1);
    q.status = 'cancelled'; q.refund = paid ? refundLine(e2.slots[q.slot]) : '';
    const who = me()?.name.split(' ')[0] || 'A player';
    (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), host: e2.hostId, text: `${who} cancelled ${fmtDate(e2.slots[q.slot][0])} on ${e2.title}. The seat is open again.`, href: '#playpal-dash', at: new Date().toISOString().slice(0, 10), read: false });
    save(); toast(`Seat cancelled. ${h2.name} is told${paid ? '; the refund follows the policy' : ''}.`);
    return r.startsWith('trip-') ? (location.hash = 'exp-' + e2.id) : render();
  }
  if (d.invtrip) { const q = db.requests.find(x => x.id === d.invtrip); return inviteDrawer(q.expId, '', q.slot); }
  if (d.invslot != null) { pick.slot = +d.invslot; inviteDrawer(invCtx.eid, $('#inv-q')?.value || ''); return render(); }
  if (d.invto) { const u = me(), e2 = exp(d.exp), s = e2.slots[pick.slot], o = db.users.find(x => x.id === d.invto);
    db.invites.push({ from: u.id, to: o.id, exp: e2.id, slot: pick.slot, at: new Date().toISOString() });
    (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36) + o.id, user: o.id, text: `${u.name.split(' ')[0]} invited you to ${e2.title} with ${host(e2.hostId).name}, ${fmtDate(s[0])} · ${s[1]}. Request your own seat.`, href: '#exp-' + e2.id, slot: pick.slot, at: new Date().toISOString().slice(0, 10), read: false });
    save(); inviteDrawer(e2.id, $('#inv-q')?.value || '', invCtx.lock); return toast(`Invite sent to ${o.name.split(' ')[0]}. It’s in their inbox.`); }
  if (d.invlink) { navigator.clipboard?.writeText(`https://playcay.co/#exp-${d.invlink}?date=${pick.slot}&ref=${db.session.me || 'demo'}`).catch(() => {}); return toast('Link copied. Anyone with it sees this date and requests their own seat.'); }
  if (d.slot != null && t.matches('.slot')) { pick.slot = +d.slot; return render(); }
  if (t.id === 'reqBtn') {
    const u = me(), id = r.slice(4); if (!u) { sessionStorage.setItem('pc.after', JSON.stringify({ r, slot: pick.slot, addons: pick.addons })); toast('Two minutes, then you’re back on this date to send it.'); location.hash = 'join'; return; }
    db.requests.push({ id: 'rq' + Date.now().toString(36), expId: id, slot: pick.slot, userId: u.id, addons: pick.addons, status: 'requested', created: new Date().toISOString().slice(0, 10) });
    delete pick.note; save(); toast(`Request sent to ${host(exp(id).hostId).name}. Most Playpals answer within a day.`); openOn = { r, slot: pick.slot, book: true }; return render();
  }
  if (t.matches('[data-scroll]')) { e.preventDefault(); $('#book')?.scrollIntoView({ behavior: 'smooth' }); return; }
  // join wizard
  if (d.pick) { draft.sports = draft.sports.includes(d.pick) ? draft.sports.filter(x => x !== d.pick) : [...draft.sports, d.pick]; keepDraft(); return render(); }
  if (d.lvl) { const had = d.lvl === 'pickleball' && draft.dupr && draft.levels.pickleball !== d.v; draft.levels[d.lvl] = d.v; if (had) { delete draft.dupr; toast('DUPR disconnected: you picked your level yourself. Connect again any time.'); } keepDraft(); return render(); }
  if (t.matches('[data-dupr]')) return duprDrawer('ask');
  if (t.matches('[data-duprgo]')) {
    duprDrawer('wait');
    return setTimeout(() => {
      const dp = { rating: 3.62, singles: 3.41, id: '7Q4K' }, u = me();
      if (location.hash === '#join') { draft.dupr = dp; draft.levels.pickleball = lvlBucket(dp.rating); keepDraft(); }
      else { u.dupr = dp; u.sports.pickleball = lvlBucket(dp.rating); save(); }
      render(); duprDrawer('done');
    }, 1600);
  }
  if (t.matches('[data-duprx]')) {
    if (location.hash === '#join') { delete draft.dupr; keepDraft(); } else { me().dupr = null; save(); }
    render(); return toast('DUPR disconnected. Your level shows as self-declared until you connect again.');
  }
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
  if (d.time) { app.time = d.time === 'other' ? (START_TIMES.includes(app.time) ? '09:00' : app.time) : d.time; keepApp(); return render(); }
  if (d.day) { app.days = app.days.includes(d.day) ? app.days.filter(x => x !== d.day) : [...app.days, d.day]; keepApp(); return render(); }
  if (t.matches('[data-newapp]')) { app = { ...appBlank(), owner: me().id, again: true }; keepApp(); return render(); }
  // host dashboard
  if (t.matches('[data-policy]')) return policyDrawer();
  if (t.matches('[data-taxdoc]')) return toast('Your 2026 tax statement arrives in January, ready for the tax office.');
  if (t.matches('[data-addslot]')) { slotDrawer(); $('#s-prev').innerHTML = `<b>${planPreview()}</b>`; return; }
  if (t.matches('[data-editprofile]')) return editDrawer();
  if (d.review) return reviewDrawer(d.review);
  if (d.clip) return clipViewer(d.clip);
  if (t.matches('[data-talk]')) { e.preventDefault(); $('#cm-t')?.focus(); $('#talk')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (t.matches('[data-almore]')) { const l = $('#al-list'), open = l.classList.toggle('open'); l.style.maxHeight = open ? [...l.children].slice(0, 3).reduce((n, x) => n + x.offsetHeight, 0) + 'px' : ''; t.setAttribute('aria-expanded', open); t.textContent = open ? 'Show less' : 'Show more'; if (!open) l.scrollTop = 0; return; }
  if (d.react) { const u = me(); if (!u) { toast('Make your profile to react.'); sessionStorage.setItem('pc.after', JSON.stringify({ r, tap: tapSel() })); location.hash = 'join'; closeDrawer(); return; }
    const w = t.closest('.rwrap'), open = w.querySelector('.rtray'); if (open) { if (t.dataset.lp) { delete t.dataset.lp; return; } open.remove(); t.setAttribute('aria-expanded', 'false'); return; }
    const my = reactsOf(d.react)[u.id]; if (my && !t.dataset.lp) return pickReact(t, d.react, my);
    t.setAttribute('aria-expanded', 'true');
    w.insertAdjacentHTML('beforeend', `<div class="rtray" role="menu" aria-label="Pick a reaction">${REACT.map(([k, l, ic]) => `<button type="button" role="menuitemradio" aria-checked="${my === k}" data-rpick="${d.react}|${k}">${ic}<span>${l}</span></button>`).join('')}</div>`);
    w.querySelector('.rtray button')?.focus(); return; }
  if (d.rpick) { const [key, k] = d.rpick.split('|'); return pickReact(t, key, k); }
  if (d.rwho) { const o = reactsOf(d.rwho), base = +d.rbase || 0;
    return openDrawer(`<h2>Reactions</h2><div class="rwho">${REACT.map(([k, l, ic]) => { const ids = Object.keys(o).filter(id => o[id] === k), extra = k === 'high5' ? base : 0; return ids.length || extra ? `<div class="rw-g"><p class="rw-h">${ic}<b>${l}</b><span class="tiny muted">${ids.length + extra}</span></p>${ids.map(id => { const a = who(id); return `<a class="rw-p" href="#player-${id}">${face(a)}<span>${esc(a?.name || 'Player')}</span></a>`; }).join('')}${extra ? `<p class="tiny muted">${plural(extra, 'more')} from players before reactions had names.</p>` : ''}</div>` : ''; }).join('')}</div>`); }
  if (d.cmt) { const p = t.closest('.post'), box = p.querySelector('.pcmts'); if (box) { box.remove(); t.setAttribute('aria-expanded', 'false'); return; }
    t.closest('.acts').insertAdjacentHTML('afterend', cmtBox(d.cmt)); t.setAttribute('aria-expanded', 'true'); p.querySelector('.cm-new input')?.focus(); return; }
  if (d.cmall) { $(`#cm-${d.cmall}`).outerHTML = cmtBox(d.cmall, true); return; }
  if (d.cmdel) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to delete'; return; }
    const m = db.comments.find(x => x.id === d.cmdel); db.comments = db.comments.filter(x => x !== m); save(); const b = $(`#cm-${m.post}`); b.outerHTML = cmtBox(m.post, true); cmtCount(m.post); return toast('Comment deleted.'); }
  if (d.cmjoin) { toast('Make your profile to comment.'); sessionStorage.setItem('pc.after', JSON.stringify({ r })); location.hash = 'join'; return; }
  if (d.pgtab) { const sec = t.closest('section') || t.parentNode.parentNode, g = d.pgtab === 'gallery'; sec.querySelectorAll('[data-pgtab]').forEach(b => b.setAttribute('aria-selected', b === t)); sec.querySelector('.pg-posts').hidden = g; sec.querySelector('.pg-gal').hidden = !g; return; }
  if (d.editpost) return postDrawer({ editpost: d.editpost });
  if (d.delpost) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to delete'; return toast('This deletes the post and its comments. It can’t be undone.'); }
    db.posts = db.posts.filter(p => p.id !== d.delpost); db.comments = (db.comments || []).filter(m => m.post !== d.delpost); save(); closeDrawer(); if (r === 'post-' + d.delpost) location.hash = me().hostId ? 'playpal-' + me().hostId : 'player-' + me().id; render(); return toast('Post deleted.'); }
  if (d.sharepost) return shareLink('post-' + d.sharepost, 'It opens this post.');
  if (d.shareplace) return shareLink('place-' + d.shareplace, 'It opens these memories: only posts set to Everyone show.');
  if (d.sharepassport) return shareLink('passport-' + d.sharepassport, 'It opens the passport: places, sessions and posts set to Everyone.');
  if (d.clipshare) { navigator.clipboard?.writeText('https://playcay.co/c/' + d.clipshare).catch(() => {}); return toast('Link copied. It opens this clip and the dates.'); }
  if (d.month) { const m = d.month, cur = $('#s-d').value; $('#s-d').value = m + '-' + (cur ? cur.slice(8) : '06'); $('#s-prev').innerHTML = `<b>${planPreview()}</b>`; return; }
  if (d.addclip) return clipDrawer(d.addclip);
  if (d.editprep) { const e2 = exp(d.editprep); prepEdit = prepKept?.eid === e2.id ? prepKept : { eid: e2.id, p: JSON.parse(JSON.stringify(e2.prep || newPrep(e2.sport))) }; return prepDrawer(); }
  if (t.matches('[data-prepcancel]')) { prepKept = null; return closeDrawer(); }
  if (d.pk != null && t.matches('[data-pk]')) { const p = curPrep(), i = p.pack.indexOf(d.pk); if (i < 0) { p.pack.push(d.pk); p.gone = (p.gone || []).filter(x => x !== d.pk); } else { p.pack.splice(i, 1); p.gone = [...new Set([...(p.gone || []), d.pk])]; } return prepRedraw(d.pk); }
  if (t.matches('[data-pkadd]')) { const v = $('#pk-new').value.trim(), p = curPrep(); if (!v) return $('#pk-new').focus(); if (!p.pack.includes(v)) p.pack.push(v.slice(0, PACK_ITEM_MAX)); prepRedraw(); return $('#pk-new')?.focus(); }
  if (t.matches('[data-prepsave]')) { const e2 = exp(prepEdit.eid), { gone, ...p } = prepEdit.p; e2.prep = p; prepKept = null; save(); closeDrawer(); toast('Saved. Players who booked see it on their trip page.'); return render(); }
  if (d.askhost) { if (!me()) { sessionStorage.setItem('pc.after', JSON.stringify({ r, tap: tapSel() })); toast('Make your profile to message a Playpal. Two minutes, then you’re back here.'); location.hash = 'join'; return; }
    if (me().hostId === d.askhost) return; return openThread('ask', [], { hostId: d.askhost }); }
  if (t.matches('[data-newpost]')) return postDrawer((d.newpost || '').includes('|') ? { cur: d.newpost } : { place: d.newpost || '' });
  if (d.fill) { const i = $('#cm'); if (i) { i.value = d.fill; i.focus(); } return; }
  if (d.rec) { const u = me(), list = recBy(d.rec), i = list.findIndex(r => r.by === u.id);
    if (i >= 0) { list.splice(i, 1); save(); render(); return toast('Recommendation removed.'); }
    return openDrawer(`<p class="hp-where">${esc(host(d.rec).name)}</p><h2>Recommend ${esc(host(d.rec).name)}</h2>
      <form id="recForm" data-h="${d.rec}" style="display:grid;gap:18px"><div class="field"><label for="rc-t">One line for the next player (optional)</label><textarea id="rc-t" rows="3" maxlength="200" placeholder="What made the day"></textarea><span class="hint">Shows with your first name and city on ${esc(host(d.rec).name)}’s page.</span></div>
      <div class="acts-row"><button class="btn sun" type="submit">Recommend</button><button class="btn line" type="button" data-close>Cancel</button></div></form>`); }
  if (t.matches('[data-clipreport]')) { closeDrawer(); return toast('Thanks. The Playcay team checks this clip within 24 hours.'); }
  if (d.follow) { const u = me(); if (!u) { toast('Make your profile to follow Playpals. We tell you when they open a date.'); sessionStorage.setItem('pc.after', JSON.stringify({ r, tap: tapSel() })); location.hash = 'join'; return; }
    const f = follows(u), on = f.includes(d.follow), who = host(d.follow)?.name || db.users.find(x => x.id === d.follow)?.name.split(' ')[0];
    on ? f.splice(f.indexOf(d.follow), 1) : f.push(d.follow); save(); if ($('#drawer').classList.contains('on')) t.outerHTML = followBtn(d.follow); else render();
    return toast(on ? `You no longer follow ${who}.` : host(d.follow) ? `Following ${who}. We tell you the day they open a date.` : `Following ${who}. You see where they play next.`); }
  if (d.hostreview) return hostReviewDrawer(db.requests.find(x => x.id === d.hostreview));
  if (t.matches('[data-quiz]')) { quiz = { sport: null, level: null, month: 'any' }; return quizDrawer(); }
  if (d.qsport) { quiz.sport = d.qsport; return quizDrawer(); }
  if (d.qlevel) { quiz.level = d.qlevel; return quizDrawer(); }
  if (d.qmonth) { quiz.month = d.qmonth; return quizDrawer(); }
  if (t.matches('[data-qback]')) { quiz = quiz.level ? { sport: quiz.sport, level: null, month: 'any' } : { sport: null, level: null, month: 'any' }; return quizDrawer(); }
  if (t.matches('[data-qjoin]')) { draft.sports = [quiz.sport]; draft.levels = { [quiz.sport]: quiz.level }; if (quiz.month !== 'any') draft.month = quiz.month; draft.step = 2; keepDraft(); closeDrawer(); location.hash = 'join'; return toast('Saved your sport and level. Three quick steps to go.'); } // no pc.after: the quiz itself ends in sign-up, so #me is where it lands
  if (d.save) { e.preventDefault(); const u = me(); if (!u) { toast('Make your profile to save trips. We tell you when they open a date.'); sessionStorage.setItem('pc.after', JSON.stringify({ r, tap: tapSel() })); location.hash = 'join'; return; }
    const sv = saved(u), on = sv.includes(d.save); on ? sv.splice(sv.indexOf(d.save), 1) : sv.push(d.save); save(); if ($('#drawer').classList.contains('on')) { t.setAttribute('aria-pressed', !on); const l = t.querySelector('span'); if (l) l.textContent = on ? 'Want to go' : 'Going list'; } else render(); return toast(on ? 'Off your going list.' : 'On your going list. We tell you when it opens a date that fits your trip.'); }
  if (d.ics) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icsFor(db.requests.find(x => x.id === d.ics))], { type: 'text/calendar' })); a.download = 'playcay-trip.ics'; a.click(); return toast('Calendar file downloading.'); }
  if (d.hstrava) return toast(`Prototype: this opens ${host(d.hstrava).name}’s Strava profile, linked and verified by Strava sign-in.`);
  if (t.matches('[data-gpx]')) return downloadGpx(exp(t.dataset.gpx));
  if (builderAct(t)) return;
  if (d.stamp) { location.hash = placeHref(me().id, d.stamp).slice(1); return; }
  if (d.dm) { const o = db.users.find(x => x.id === d.dm); if (!o || !playedWith(me()).includes(o)) return toast('You can message people after you play a session together.'); return openThread('dm', [o.id]); }
  if (d.crew) { const o = db.users.find(x => x.id === d.crew); return openThread('crew', [o.id], { name: `${me().name.split(' ')[0]} & ${o.name.split(' ')[0]}`, msgs: [{ from: 'sys', text: 'Crew started. Invite up to 8 friends, pick a date, and everyone books their own seat.', at: new Date().toISOString() }] }); }
  if (d.crewinvite) { const t2 = db.threads.find(x => x.id === d.crewinvite); if (t2.members.length >= 8) return toast('A crew holds 8 players. Start another for a bigger group.'); navigator.clipboard?.writeText('https://playcay.co/crew/' + t2.id).catch(() => {}); return toast('Crew link copied. Friends who join with it land in this chat.'); }
  if (d.report === 'post' || d.report === 'comment') return toast(`Thanks. The Playcay team checks this ${d.report} within 24 hours. You can also hide it by blocking its author from their page.`);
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
    if (d.to === 'confirmed') { e2.slots[q.slot][3]++; joinBookingChat(q); const who = db.users.find(x => x.id === q.userId);
      db.users.filter(x => (x.follows || []).includes(q.userId)).forEach(x => (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36) + x.id, user: x.id, text: `${who.name.split(' ')[0]} is going to ${e2.title} on ${fmtDate(e2.slots[q.slot][0])}. See if a seat is free.`, href: '#exp-' + e2.id, at: new Date().toISOString().slice(0, 10), read: false })); }
    if (d.to === 'done') { const p = db.users.find(x => x.id === q.userId); (p.stamps ||= []).push([e2.sport, e2.city]); (p.checked ||= {})[e2.sport] = true; (p.history ||= []).unshift({ exp: e2.id, date: e2.slots[q.slot][0], host: e2.hostId, note: 'Played the full session at the group’s pace. Welcome back any time.' }); }
    save(); toast({ confirmed: 'Confirmed. A chat for this date is open in your inbox.', declined: 'We asked the player to pick another date.', done: 'Stamped. The player’s level now shows “checked by Playpal”.' }[d.to]); return render();
  }
  // admin
  if (d.tab) { atab = d.tab; return render(); }
  if (t.matches('[data-reset]')) { resetDb(); db.session = { as: 'admin' }; save(); toast('Demo data reset.'); return render(); }
  if (t.matches('tr[data-app]')) return appDrawer(d.app);
  if (d.decide) {
    const a = db.hostApps.find(x => x.id === $('#drawer').dataset.app); a.status = d.decide;
    if (d.decide === 'needs_info') a.note = 'Please send your first-aid certificate.';
    if (d.decide === 'rejected') a.note = 'this route needs more players coming through first.';
    if (d.decide !== 'approved' && a.userId) (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), user: a.userId, text: d.decide === 'needs_info' ? `Your Playpal application needs one more thing: ${a.note}` : 'About your Playpal application: not this time. Our note says why, and you can apply again in 3 months.', href: '#playpal-apply', at: new Date().toISOString().slice(0, 10), read: false });
    if (d.decide === 'approved' && !db.hosts.find(h => h.id === a.id)) {
      const owner = db.users.find(x => x.id === a.userId);
      if (owner) { owner.hostId = a.id; owner.role = 'host'; (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), user: owner.id, text: 'You’re a Playpal. Your badge is live: plan your first dates.', href: '#playpal-dash', at: new Date().toISOString().slice(0, 10), read: false }); }
      db.hosts.push({ id: a.id, name: a.name.split(' ')[0], photo: a.photo, city: a.city, country: a.country, sports: [a.sport], langs: a.langs || 'English', since: 'Dec 2026', sessions: 0, rating: 'New', bio: a.story });
      db.experiences.push({ id: a.id + '-1', hostId: a.id, sport: a.sport, country: a.country, city: a.city, img: SPORT[a.sport].img, title: a.exp.title, local: a.exp.local || a.story, level: a.exp.lvl || 'All levels', km: a.exp.km || null, up: a.exp.up ?? null, hours: 3, max: +a.exp.max || 6, price: +a.exp.price || 25, line: a.exp.line || null, meet: a.exp.meet || null, slots: [[firstDay(a.exp.days), a.exp.time || '07:00', +a.exp.max || 6, 0]], addons: [], prep: a.prep });
    }
    save(); closeDrawer(); toast({ approved: `${a.name} is a Playpal. Badge and first date are live.`, needs_info: `We asked ${a.name} for more.`, rejected: `${a.name} was declined with a kind note.` }[d.decide]); return render();
  }
  if (t.matches('[data-close]') ) return closeDrawer();
});
$('#scrim').onclick = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-app]')) appDrawer(e.target.dataset.app); });
// The route search sits inside the application form: Enter searches instead of sending the step.
for (const [ev, on] of [['pointerover', true], ['pointerout', false], ['focusin', true], ['focusout', false]])
  document.addEventListener(ev, e => { const li = e.target.closest?.('[data-jkm]'); if (li) jrFocus(li.dataset.jexp, +li.dataset.jkm, on); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'b-q') { e.preventDefault(); builderSearch(e.target.value); } });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'po-m') { const fs = [...t.files], th = $('#po-thumbs'); th.querySelectorAll('img,video').forEach(x => URL.revokeObjectURL(x.src));
    th.innerHTML = fs.slice(0, POST_PHOTOS_MAX).map(f => f.type.startsWith('video/') ? `<video src="${URL.createObjectURL(f)}#t=0.5" muted playsinline></video>` : `<img src="${URL.createObjectURL(f)}" alt="">`).join('');
    t.closest('.po-pick').querySelector('span').textContent = fs.length ? `${plural(fs.length, 'file')} picked · change` : 'Add photos or a video'; return; }
  if (t.dataset.bgpx != null) return builderGpx(t.files[0]);
  if (t.id === 'fm') { filt.month = t.value; return render(); }
  if (t.id === 's-e') { $('#demand').innerHTML = demandBox(exp(t.value)); return; }
  if (t.id === 's-r' || t.id === 's-d') { $('#s-prev').innerHTML = `<b>${planPreview()}</b>`; return; }
  if (t.id === 's-n' || t.id === 's-c') { $('#s-why').textContent = `Under ${Math.min(+$('#s-n').value, +$('#s-c').value)} players ${MIN_PLAYERS_HOURS} hours before, players are moved for free or refunded. You decide nothing at 5 am.`; return; }
  if (t.dataset.pack) { const q = db.requests.find(x => x.id === t.dataset.pack), items = packOf(exp(q.expId)), v = t.value, kept = (q.packed || []).filter(x => items.includes(x)); q.packed = t.checked ? [...new Set([...kept, v])] : kept.filter(x => x !== v); save(); $('#packn').textContent = `${q.packed.length} of ${items.length} packed`; return; }
  if (t.dataset.addon) { const id = t.dataset.addon; pick.addons = t.checked ? [...pick.addons, id] : pick.addons.filter(x => x !== id); const r = location.hash.slice(5); $('#sum').innerHTML = sumHtml(exp(r)); return; }
  if (t.id === 'jm') { draft.month = t.value; keepDraft(); return; }
  if (t.dataset.chk) { const a = db.hostApps.find(x => x.id === $('#drawer').dataset.app); a.checks[t.dataset.chk] = t.checked; if (a.status === 'submitted') a.status = 'in_review'; save(); appDrawer(a.id); render(); return; }
  if (t.dataset.ab) { app[t.dataset.ab] = t.checked; keepApp(); return render(); }
  if (t.dataset.a === 'country') { app.country = t.value; keepApp(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { filt.q = e.target.value.slice(0, 80); $('#results').innerHTML = exploreResults(); $$('#results .rv').forEach(el => el.classList.add('in')); return; }
  const t = e.target;
  const map = { js: 'strava', jn: 'name', je: 'email', jh: 'home' };
  if (map[t.id]) { draft[map[t.id]] = t.value; keepDraft(); const btn = $('#joinForm button[type=submit]'); const ok = draft.step === 3 ? !draft.strava || !!stravaId(draft.strava) : /\S+@\S+\.\S+/.test(draft.email) && draft.name.trim().length > 1; btn.disabled = !ok; if (draft.step === 3) btn.textContent = draft.strava ? 'Continue' : 'Skip for now'; return; }
  if (t.dataset.a) { app[t.dataset.a] = t.value; keepApp(); if (t.dataset.a === 'price') $('#takehome').textContent = takeHome(); const st = app.step; const ok = [app.name.trim() && app.city.trim(), app.sport && app.story.trim(), app.title.trim() && +app.price >= MIN_PRICE, true, app.agree][st]; $('#appForm button[type=submit]').disabled = !ok; }
});
document.addEventListener('click', e => $$('.rtray').forEach(x => { if (!x.parentNode.contains(e.target)) { x.remove(); x.parentNode?.querySelector('[data-react]')?.setAttribute('aria-expanded', 'false'); } }), true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.rtray').forEach(x => { const b = x.parentNode.querySelector('[data-react]'); x.remove(); b?.setAttribute('aria-expanded', 'false'); b?.focus(); }); });
document.addEventListener('submit', e => {
  if (e.target.id === 'editForm') { e.preventDefault(); return saveProfile(e.target); }
  if (e.target.id === 'appReply') { e.preventDefault(); const a = db.hostApps.find(x => x.userId === me().id), v = $('#a-reply').value.trim(); if (!v) return; a.reply = v; a.status = 'in_review'; save(); toast('Sent. We reply within 3 working days, in your inbox.'); return render(); }
  if (e.target.id === 'reviewForm') { e.preventDefault(); return saveReview(e.target); }
  if (e.target.id === 'clipForm') { e.preventDefault(); return saveClip(e.target); }
  if (e.target.id === 'postForm') { e.preventDefault(); return savePost(e.target); }
  if (e.target.dataset.cmform) { e.preventDefault(); const pid = e.target.dataset.cmform, [text, hid] = mask(e.target.t.value.trim()), u = me(); if (!text) return toast('Write a comment first.');
    (db.comments ||= []).push({ id: 'm' + Date.now().toString(36), post: pid, by: u.hostId || u.id, text, at: new Date().toISOString().slice(0, 10) });
    const p = db.posts.find(x => x.id === pid); if (p && p.by !== (u.hostId || u.id)) (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), ...(db.users.some(x => x.id === p.by) ? { user: p.by } : { host: p.by }), text: `${u.name.split(' ')[0]} commented on your post: “${text.slice(0, 60)}”`, href: '#post-' + pid, at: new Date().toISOString().slice(0, 10) });
    save(); $(`#cm-${pid}`).outerHTML = cmtBox(pid, true); cmtCount(pid); $(`#cm-${pid} .cm-new input`)?.focus(); return toast(hid ? 'Sent. A contact detail was hidden.' : 'Comment sent.'); }
  if (e.target.id === 'recForm') { e.preventDefault(); const h = e.target.dataset.h, [text] = mask($('#rc-t').value.trim());
    if (!playedHost(me(), h)) return toast('Only players who played with this Playpal can recommend them.');
    recBy(h).push({ by: me().id, text, at: new Date().toISOString() }); save(); closeDrawer(); render(); return toast(`Thanks. ${host(h).name} sees it, and so do the next players.`); }
  if (e.target.id === 'cmtForm') { e.preventDefault(); const [txt, hid] = mask($('#cm-t').value.trim()); if (!txt) return;
    (db.comments ||= []).push({ id: 'm' + Date.now().toString(36), clip: e.target.dataset.clip, by: me().hostId || me().id, text: txt, at: new Date().toISOString().slice(0, 10) }); save(); clipViewer(e.target.dataset.clip); $('#talk')?.scrollIntoView({ block: 'end' }); return toast(hid ? 'Posted. Contact details are hidden: book through Playcay.' : 'Posted.'); }
  if (e.target.id === 'hostReviewForm') { e.preventDefault(); return saveHostReview(e.target); }
  if (e.target.id === 'chatForm') {
    e.preventDefault(); const u = me(), t2 = db.threads.find(x => x.id === e.target.dataset.t), [text, hid] = mask($('#cm').value.trim()); if (!text) return;
    t2.msgs.push({ from: myId(u), text, at: new Date().toISOString() }); save(); render(); $('.msgs')?.lastElementChild?.scrollIntoView({ block: 'end' });
    // Demo: the sample host answers a first question, so the flow can be walked end to end.
    if (t2.kind === 'ask' && !u.hostId && !t2.msgs.some(m => m.from === 'h:' + t2.hostId)) setTimeout(() => { const h = host(t2.hostId);
      t2.msgs.push({ from: 'h:' + h.id, text: `Hi ${u.name.split(' ')[0]}, thanks for asking! From your profile your level fits. Request the date you like and I confirm within ${h.track?.reply || 'a day'}. The gear list comes with the booking.`, at: new Date().toISOString() });
      save(); if (location.hash === '#chat-' + t2.id) render(); }, 1400);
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
    db.hostApps.unshift({ id, userId: me()?.id, name: app.name.trim(), city: app.city.trim(), country: app.country, sport: app.sport, photo: me()?.photo || 'img/campfire.jpg', langs: app.langs, submitted: new Date().toISOString().slice(0, 10), status: 'submitted', story: app.story.trim(), exp: { title: app.title.trim(), local: app.local.trim(), lvl: (app.lvl || '').trim(), meet: app.meet.trim(), days: app.days, time: app.time, line: app.route?.length > 1 ? app.route : null, km: +app.km || null, up: +app.up || null, max: +app.max || 6, price: +app.price },
      checks: { id: false, refs: false, call: false, trial: false, firstaid: app.firstaid }, prep: { pack: (app.prep || newPrep(app.sport, app)).pack, train: (app.prep?.train || '').trim(), fuel: (app.prep?.fuel || '').trim(), travel: (app.prep?.travel || '').trim() } });
    (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), user: me()?.id, text: 'Application received. We reply within 3 working days; the ID-check link comes here.', href: '#playpal-apply', at: new Date().toISOString().slice(0, 10), read: false });
    app.sent = id; app.again = false; save(); keepApp(); return render();
  }
  if (e.target.id === 'slotForm') {
    const ex = exp($('#s-e').value), ds = planDates(), t0 = $('#s-t').value, cap = +$('#s-c').value, min = Math.min(+$('#s-n').value, cap);
    ds.forEach(d => ex.slots.push([d, t0, cap, 0, min])); ex.slots.sort((a, b) => a[0].localeCompare(b[0]));
    const months = new Set(ds.map(d => d.slice(0, 7)));
    const why = p => p.sports[ex.sport] && p.trips.some(t => t.country === ex.country && months.has(t.month)) ? 'It matches your trip.' : (p.saved || []).includes(ex.id) ? 'It’s on your going list.' : (p.follows || []).includes(ex.hostId) ? 'You follow ' + host(ex.hostId).name + '.' : '';
    const fits = db.users.filter(why);
    fits.forEach(p => (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36) + p.id, user: p.id, text: `${host(ex.hostId).name} opened ${ds.length === 1 ? fmtDate(ds[0]) : ds.length + ' dates from ' + fmtDate(ds[0])} on ${ex.title}. ${why(p)}`, href: '#exp-' + ex.id, at: new Date().toISOString().slice(0, 10), read: false }));
    save(); closeDrawer(); toast(`${ds.length === 1 ? 'Date' : ds.length + ' dates'} published.${fits.length ? ` ${fits.length} ${fits.length === 1 ? 'player' : 'players'} got an alert: a matching trip, the going list or a follow.` : ' Players get an alert when it matches their trip.'}`); return render();
  }
});

/* ---------- Inbox: updates and chats ---------- */
const myId = u => u.hostId ? 'h:' + u.hostId : u.id;
const isMember = (t, u) => t.members.includes(u.id) || (!!u.hostId && t.hostId === u.hostId);
const person = id => id.startsWith('h:') ? host(id.slice(2)) : db.users.find(x => x.id === id);
const face = (pp, cls = '') => pp?.photo ? `<img class="cf ${cls}" src="${pp.photo}" alt="">` : `<span class="cf ${cls}">${esc(initials(pp?.name || '?'))}</span>`;
const fmtAt = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const myThreads = u => (db.threads ||= []).filter(t => isMember(t, u));
// An alert for a Playpal is addressed to the Playpal, so it reaches whichever account runs that Playpal.
const myAlerts = u => (db.alerts ||= []).filter(a => a.user === u.id || (a.host && a.host === u.hostId));
const unseen = (t, u) => t.msgs.length - ((t.seen || {})[myId(u)] || 0);
const unreadCount = u => myAlerts(u).filter(a => !a.read).length + myThreads(u).filter(t => unseen(t, u) > 0).length;
// People you played with: same experience, same date. Only they can message you directly.
const playedWith = u => db.users.filter(o => o.id !== u.id && (o.history || []).some(x => (u.history || []).some(y => y.exp === x.exp && y.date === x.date)));
const bookingEnd = t => { const d = new Date(exp(t.expId).slots[t.slot][0] + 'T12:00'); d.setDate(d.getDate() + 7); return d; };
function threadTitle(t, u) {
  if (t.kind === 'booking') { const e = exp(t.expId); return [e.title, `Session chat · ${fmtDate(e.slots[t.slot][0])}`]; }
  if (t.kind === 'ask') return u.hostId === t.hostId ? [person(t.members[0])?.name || 'Player', 'Question before booking'] : [host(t.hostId).name, 'Before you book'];
  const others = t.members.filter(m => m !== u.id).map(m => person(m)?.name.split(' ')[0]);
  return t.kind === 'crew' ? [t.name, `Crew · ${plural(t.members.length, 'player')}`] : [others.join(', '), 'Played together'];
}
// Contacts and links stay hidden so plans and payment stay inside Playcay, where both sides are protected.
function mask(text) {
  let hid = false;
  const out = text.replace(/https?:\/\/\S+|\b[\w.-]+\.(com|co|me|link|ly|io|vn|mx)(\/\S*)?|[\w.+-]+@[\w-]+\.[\w.]+|\b(?:insta(?:gram)?|ig|tiktok|zalo|whats ?app|telegram|fb|facebook|kakao|snap(?:chat)?)\b[\s:]*@?[\w.]{2,}|@[\w.]{3,}|\+?\d[\d\s().-]{7,}\d/gi, () => { hid = true; return '[hidden by Playcay]'; });
  return [out, hid];
}
function threadList(u, empty) {
  const ts = myThreads(u).sort((a, b) => (b.msgs.at(-1)?.at || '').localeCompare(a.msgs.at(-1)?.at || ''));
  if (!ts.length) return `<p class="muted small">${empty}</p>`;
  return ts.map(t => { const [title, sub] = threadTitle(t, u), last = t.msgs.at(-1), n = unseen(t, u);
    return `<a class="thr ${n > 0 ? 'new' : ''}" href="#chat-${t.id}">${t.kind === 'booking' ? `<img class="cf" src="${exp(t.expId).img}" alt="">` : t.kind === 'ask' && u.hostId !== t.hostId ? face(host(t.hostId)) : face(person(t.members.find(m => m !== u.id) || u.id))}
      <span><b>${esc(title)}</b><span class="tiny muted">${esc(sub)}</span><span class="small">${last ? esc((last.from === myId(u) ? 'You: ' : '') + last.text) : 'No messages yet'}</span></span>${n > 0 ? `<i class="dot" aria-label="${n} new">${n}</i>` : ''}</a>`; }).join('');
}
function inboxView() {
  const u = me(); if (!u) return gate('Make your profile to get updates and chats.', 'join', 'Create your profile', { after: 'inbox' });
  const al = alertsOf(u), shown = 1;
  const html = `<div class="page"><div class="wrap" style="max-width:860px">
    <div class="page-head"><div><h1 class="t-page">Inbox</h1><p class="muted">Dates that match your trips, places getting closer, and your chats.</p></div></div>
    <div class="panel"><div class="sec-row"><h3>Updates</h3>${al.length > shown ? `<a class="link small" href="#updates">See all ${al.length}</a>` : ''}</div>${al.length ? `<div class="al-list" id="al-list">${al.map(alertRow).join('')}</div>${al.length > shown ? `<button class="link small" type="button" data-almore aria-expanded="false" aria-controls="al-list">Show more</button>` : ''}`
      : u.hostId ? `<p class="muted small">Nothing new yet. Requests, cancellations and team notes land here.</p><a class="link small" href="#playpal-dash">Your dashboard</a>` : u.trips?.length ? `<p class="muted small">Nothing new yet. We tell you here the moment a Playpal opens a date on your trip.</p><a class="link small" href="#explore">Find a date</a>` : `<p class="muted small">Save a trip on your profile and we tell you the moment a Playpal opens a date in your sport and month.</p><a class="link small" href="#me">Add a trip</a>`}</div>
    <div class="panel" style="margin-top:22px"><h3>Chats</h3>${threadList(u, u.hostId ? 'When you confirm a player, a chat for that date opens here.' : 'A chat opens when a Playpal confirms your date. People you played with can message you too.')}${u.hostId ? '<a class="link small" href="#playpal-dash">Your dashboard</a>' : '<a class="link small" href="#explore">Find a date</a>'}</div>
  </div></div>${footer()}`;
  al.forEach(a => a.read = true); save();
  return html;
}
// The inbox opens on the newest update; Show more scrolls three in place, See all is its own page (founder: foundation first, tune with data).
const alertsOf = u => myAlerts(u).map((a, i) => [a, i]).sort(([a, i], [b, j]) => b.at.localeCompare(a.at) || j - i).map(([a]) => a); // newest first, same day too
const alertRow = a => `<a class="alert ${a.read ? '' : 'new'}" href="${a.href}"${a.slot != null ? ` data-date="${a.slot}"` : ''}><i aria-hidden="true"></i><span>${esc(a.text)}<span class="tiny muted">${fmtDate(a.at)}</span></span></a>`;
function updatesView() {
  const u = me(); if (!u) return gate('Make your profile to get updates and chats.', 'join', 'Create your profile', { after: 'updates' });
  const al = alertsOf(u), html = `<div class="page"><div class="wrap" style="max-width:860px"><a class="link small" href="#inbox">← Inbox</a>
    <div class="page-head"><div><h1 class="t-page">All updates</h1><p class="muted">${plural(al.length, 'update')}, newest first.</p></div></div>
    <div class="panel">${al.map(alertRow).join('') || '<p class="muted small">Nothing yet.</p>'}</div></div></div>${footer()}`;
  al.forEach(a => a.read = true); save();
  return html;
}
function chatView(id) {
  const u = me(), t = (db.threads || []).find(x => x.id === id);
  if (!u) return gate('Make your profile to chat.', 'join', 'Create your profile', { after: 'inbox' });
  if (!t || !isMember(t, u)) return gate('This chat is only for the people in it.', 'inbox', 'Back to inbox');
  (t.seen ||= {})[myId(u)] = t.msgs.length; save();
  const [title, sub] = threadTitle(t, u), closed = t.kind === 'booking' && bookingEnd(t) < new Date(), blocked = t.blocked?.includes(myId(u));
  const note = t.kind === 'booking' ? `For this session only. Closes ${bookingEnd(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, 7 days after you play. Phone numbers, emails and links stay hidden: pay only through Playcay, where your money is protected.`
    : t.kind === 'ask' ? 'Ask anything before you book: level, gear, dates. Phone numbers, emails and links stay hidden so payment stays protected on Playcay.'
    : t.kind === 'crew' ? 'Your crew. Pick a date together, everyone books their own seat.' : 'You can message each other because you played a session together.';
  return `<div class="page"><div class="wrap chat">
    <a class="link small" href="#inbox">← Inbox</a>
    <header class="chat-h"><div class="faces">${t.hostId ? face(host(t.hostId)) : ''}${t.members.map(m => face(person(m))).join('')}</div>
      <div><h1>${esc(title)}</h1><span class="small muted">${esc(sub)}</span></div>
      <div class="acts-row">${t.kind === 'crew' ? `<button class="btn sm sun" type="button" data-crewinvite="${t.id}">Invite</button><a class="btn sm line" href="#explore">Pick a date</a>` : ''}${t.kind === 'booking' ? `<a class="btn sm line" href="#exp-${t.expId}">Session</a>` : ''}</div></header>
    <p class="chat-note tiny">${note} <span class="chat-safe"><button class="link tiny" type="button" data-report="${t.id}">Report</button>${t.kind !== 'booking' ? `<button class="link tiny" type="button" data-block="${t.id}">${blocked ? 'Unblock' : 'Block'}</button>` : ''}</span></p>
    ${t.kind === 'ask' && !t.msgs.length ? `<div class="ask-chips" role="group" aria-label="Start with">${['Is my level right for this?', 'What should I bring?', 'Any dates in March?'].map(q => `<button class="chip line" type="button" data-fill="${q}">${q}</button>`).join('')}</div>` : ''}
    <div class="msgs">${t.msgs.map(m => m.from === 'sys' ? `<p class="sys tiny">${esc(m.text)}</p>` : `<div class="msg ${m.from === myId(u) ? 'mine' : ''}">${m.from === myId(u) ? '' : face(person(m.from))}<div><span class="tiny muted">${esc(person(m.from)?.name.split(' ')[0] || '')} · ${fmtAt(m.at)}</span><p>${esc(m.text)}</p></div></div>`).join('')}</div>
    ${closed || blocked ? `<p class="muted small chat-off">${blocked ? 'You blocked this chat. Nobody here can message you.' : 'This session chat has closed. Message people you played with from your profile.'}</p>`
      : `<form class="composer" id="chatForm" data-t="${t.id}"><label class="sr" for="cm">Message</label><input id="cm" autocomplete="off" placeholder="Write a message" required maxlength="600"><button class="btn sun" type="submit">Send</button></form>`}
  </div></div>`;
}
function openThread(kind, others, extra = {}) {
  const u = me(), all = [u.id, ...others];
  // Same people, same kind: reopen it instead of starting a second one.
  let t = (db.threads ||= []).find(x => x.kind === kind && (x.hostId || null) === (extra.hostId || null) && x.members.length === all.length && all.every(m => x.members.includes(m)));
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

/* ---------- Reviews (two-way, shown when both sides are in or after 14 days) ---------- */
const TAGS = ['As described', 'Pace fit my level', 'Felt part of the crew', 'Great route', 'Arrived ready'];
const REVEAL_DAYS = 14; // a side shows alone after two weeks so one silent side can't hide the other
const revs = () => (db.reviews ||= []);
const sideOf = (side, ex, date, user) => revs().find(r => r.side === side && r.exp === ex && r.date === date && r.user === user);
function shown(r) {
  if (!r.user) return true; // reviews written before two-way reviews existed
  const other = sideOf(r.side === 'player' ? 'host' : 'player', r.exp, r.date, r.user);
  return !!other || (Date.now() - new Date(r.date + 'T12:00')) / 864e5 > REVEAL_DAYS;
}
const playerReviews = f => revs().filter(r => r.side === 'player' && f(r) && shown(r)).sort((a, b) => b.at.localeCompare(a.at));
const stars = n => `<span class="stars" aria-label="${n} of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
function hostRating(h) {
  const rs = playerReviews(r => r.host === h.id);
  const added = rs.filter(r => r.user); // seed rating already counts the older ones
  if (!h.sessions && !added.length) return 'New';
  return added.length ? +((h.rating * h.sessions + added.reduce((n, r) => n + r.hostStars, 0)) / (h.sessions + added.length)).toFixed(2) : h.rating;
}
function reviewCards(list) {
  return list.map(r => { const who = r.user ? db.users.find(x => x.id === r.user) : null;
    return `<figure class="rvw panel">${r.photo ? `<img src="${r.photo}" alt="" loading="lazy">` : ''}<div>${stars(r.expStars ?? r.hostStars)}<blockquote>${esc(r.text)}</blockquote>
      ${r.tags?.length ? `<div class="tagrow">${r.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <figcaption class="small muted">${esc(who ? who.name.split(' ')[0] : r.name)}${who ? '' : ', ' + esc(r.country)} · ${new Date(r.date + 'T12:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</figcaption></div></figure>`; }).join('');
}
// Sessions this player played but hasn't reviewed yet.
const toReview = u => (u.history || []).filter(x => !sideOf('player', x.exp, x.date, u.id));
function reviewDrawer(key) {
  const [ex, date] = key.split('|'), e = exp(ex), h = host(e.hostId);
  const starRow = (name, label) => `<fieldset class="field"><legend class="lab">${label}</legend><div class="starpick" role="radiogroup">${[5, 4, 3, 2, 1].map(n => `<label><input type="radio" name="${name}" value="${n}" required><span aria-hidden="true">★</span><span class="sr">${n} stars</span></label>`).join('')}</div></fieldset>`;
  openDrawer(`<p class="hp-where">${fmtDate(date)}</p><h2>How was ${esc(e.title)}?</h2>
    <form id="reviewForm" data-key="${key}" style="display:grid;gap:18px">
      ${starRow('hs', `${esc(h.name)}, your Playpal`)}${starRow('es', 'The route and the day')}
      <fieldset class="field"><legend class="lab">What was true?</legend><div class="tagpick">${TAGS.map(t => `<label><input type="checkbox" value="${esc(t)}"><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
      <div class="field"><label for="rv-t">A few words for the next player</label><textarea id="rv-t" rows="3" maxlength="500" required placeholder="What should they know?"></textarea></div>
      <div class="field"><label for="rv-p">A photo from the day</label><input id="rv-p" type="file" accept="image/*"><span class="hint">Optional. It shows with your review.</span></div>
      <div class="field"><label for="rv-x">Just for Playcay</label><textarea id="rv-x" rows="2" maxlength="500" placeholder="Anything we should know. ${esc(h.name)} won’t see this."></textarea></div>
      <p class="tiny muted">${esc(h.name)} reviews you too. Both show once you’ve both written, or in ${REVEAL_DAYS} days.</p>
      <div class="acts-row"><button class="btn sun" type="submit">Send review</button><button class="btn ghost" type="button" data-close>Later</button></div>
    </form>`);
}
async function saveReview(f) {
  const u = me(), [ex, date] = f.dataset.key.split('|'), e = exp(ex), file = $('#rv-p', f).files[0];
  let photo = null; if (file) { try { photo = await shrinkPhoto(file); } catch { return toast('That photo didn’t open. Try a JPG or PNG.'); } }
  revs().push({ id: 'rv' + Date.now().toString(36), side: 'player', exp: ex, date, user: u.id, host: e.hostId, hostStars: +f.hs.value, expStars: +f.es.value,
    tags: $$('.tagpick input:checked', f).map(x => x.value), text: $('#rv-t', f).value.trim(), photo, private: $('#rv-x', f).value.trim(), at: new Date().toISOString().slice(0, 10) });
  save(); closeDrawer(); render(); postDrawer({ cur: `${e.city}|${e.id}|${date}`, lead: 'Review saved. Want to keep a photo or a line from the day in your passport?' }); toast(sideOf('host', ex, date, u.id) ? 'Thanks. Your review is live, next to ' + host(e.hostId).name + '’s.' : 'Thanks. It shows once ' + host(e.hostId).name + ' has reviewed you too.');
}
// Host side: marking a session played is the review. The note becomes the player's Playcay history line.
function hostReviewDrawer(q) {
  const e = exp(q.expId), p = db.users.find(x => x.id === q.userId), sp = SPORT[e.sport];
  openDrawer(`<p class="hp-where">${fmtDate(e.slots[q.slot][0])} · ${esc(e.title)}</p><h2>How did ${esc(p.name.split(' ')[0])} play?</h2>
    <form id="hostReviewForm" data-rq="${q.id}" style="display:grid;gap:18px">
      <div class="field"><label for="hr-l">${sp.name} level you saw</label><select id="hr-l">${sp.scale.map(l => `<option ${p.sports[e.sport]?.startsWith(l.split(' · ')[0]) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><span class="hint">This becomes “Checked by Playpal” on their profile.</span></div>
      <div class="two"><label class="addon"><input type="checkbox" id="hr-o" checked><span>On time</span></label><label class="addon"><input type="checkbox" id="hr-a" checked><span>I’d play with them again</span></label></div>
      <div class="field"><label for="hr-n">One line for their Playcay history</label><textarea id="hr-n" rows="2" maxlength="200" required placeholder="What other Playpals should know"></textarea></div>
      <div class="field"><label for="hr-p">Photos from the session</label><input id="hr-p" type="file" accept="image/*" multiple><span class="hint">Players get them on their profile. Shown on your experience too.</span></div>
      <div class="acts-row"><button class="btn sun" type="submit">Mark played</button><button class="btn line" type="button" data-close>Cancel</button></div>
    </form>`);
}
async function saveHostReview(f) {
  const q = db.requests.find(x => x.id === f.dataset.rq), e = exp(q.expId), p = db.users.find(x => x.id === q.userId), date = e.slots[q.slot][0];
  const shots = []; for (const file of [...$('#hr-p', f).files].slice(0, 6)) { try { shots.push(await shrinkPhoto(file)); } catch { return toast('A photo didn’t open. Try JPG or PNG.'); } }
  const note = $('#hr-n', f).value.trim(), level = $('#hr-l', f).value;
  q.status = 'done';
  (p.stamps ||= []).push([e.sport, e.city]); (p.checked ||= {})[e.sport] = true; p.sports[e.sport] = level;
  (p.history ||= []).unshift({ exp: e.id, date, host: e.hostId, note });
  revs().push({ id: 'rv' + Date.now().toString(36), side: 'host', exp: e.id, date, user: p.id, host: e.hostId, level, onTime: $('#hr-o', f).checked, again: $('#hr-a', f).checked, note, at: new Date().toISOString().slice(0, 10) });
  shots.forEach(src => (db.photos ||= []).push({ exp: e.id, date, src, by: e.hostId }));
  (db.alerts ||= []).push({ id: 'a' + Date.now().toString(36), user: p.id, text: `${host(e.hostId).name} stamped your passport for ${e.title}${shots.length ? ' and added photos' : ''}. Tell the next player how it was.`, href: '#me', at: new Date().toISOString().slice(0, 10), read: false });
  save(); closeDrawer(); render(); postDrawer({ cur: `${e.city}|${e.id}|`, lead: 'Played and stamped. Share a moment from the session with your followers?' }); toast('Played and stamped. ' + p.name.split(' ')[0] + ' gets your note and is asked to review the day.');
}

/* ---------- Find your trip: three taps before any sign-up ---------- */
let quiz = { sport: null, level: null, month: 'any' };
function quizDrawer() {
  const sp = quiz.sport && SPORT[quiz.sport];
  const res = quiz.sport ? db.experiences.filter(e => e.sport === quiz.sport && (quiz.month === 'any' || e.slots.some(x => x[0].startsWith(quiz.month)))) : [];
  const fits = e => !quiz.level || e.level.includes(quiz.level.split(' · ')[0]) || e.level.includes(quiz.level.split(' ')[0]);
  openDrawer(`<p class="hp-where">Find your trip</p><h2>${!quiz.sport ? 'What do you play?' : !quiz.level ? 'How do you play it?' : 'When are you going?'}</h2>
    <div class="quiz-steps"><i class="${quiz.sport ? 'on' : ''}"></i><i class="${quiz.level ? 'on' : ''}"></i><i class="${quiz.level ? 'on' : ''}"></i></div>
    ${!quiz.sport ? `<div class="quiz-grid">${Object.entries(SPORT).map(([k, x]) => `<button type="button" data-qsport="${k}"><img src="${x.img}" alt=""><b>${x.name}</b></button>`).join('')}</div>`
    : !quiz.level ? `<div class="lvl-opts">${sp.scale.map(l => { const [c, d] = l.split(' · '); return `<button type="button" data-qlevel="${esc(l)}"><b>${esc(c)}</b>${d ? `<span>${esc(d)}</span>` : ''}</button>`; }).join('')}</div><button class="link small" type="button" data-qback>← Change sport</button>`
    : `<div class="lvl-opts" role="group" aria-label="Month">${[['any', 'Any time'], ['2027-01', 'January'], ['2027-02', 'February'], ['2027-03', 'March']].map(([v, l]) => `<button type="button" data-qmonth="${v}" aria-pressed="${quiz.month === v}"><b>${l}</b></button>`).join('')}</div>
      <h3 style="margin-top:6px">${res.length ? `${res.length} ${res.length === 1 ? 'trip' : 'trips'} for you` : 'No Playpal for that mix yet'}</h3>
      ${res.length ? res.map(e => `<a class="qres" href="#exp-${e.id}" data-close><img src="${e.img}" alt=""><span><b>${esc(e.title)}</b><span class="small muted">${esc(e.city)}, ${FLAG[e.country]} · ${money(e.price)} · level ${esc(e.level)}</span><span class="tiny ${fits(e) ? 'ok' : 'muted'}">${fits(e) ? '✓ Your level fits' : 'Check the level with the Playpal'}</span></span></a>`).join('')
        : `<p class="muted small">Add your name and we tell you the day a Playpal opens. Most places open at 30 players.</p><a class="btn sm" href="#unlock" data-close>See what opens next</a>`}
      ${me() ? '' : `<button class="btn sun" type="button" data-qjoin>Save this and make my profile</button>`}
      <button class="link small" type="button" data-qback>← Start over</button>`}`);
}

// A new Playpal's first date: the first of their usual days from February, when the season's first dates open.
const firstDay = (days = []) => { const d = new Date('2027-02-01T12:00'), want = days.map(x => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(x)).filter(i => i >= 0); while (want.length && !want.includes(d.getDay())) d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
/* ---------- Trip prep: a reason to open Playcay every day before you go ---------- */
const PACK = { hiking: ['Shoes with grip', 'Rain jacket', '2 L of water', 'Snacks for the climb', 'Cash for the market'], running: ['Running shoes', 'Light layer for 5 am', 'Water bottle', 'Change of shirt for breakfast'],
  cycling: ['Helmet', 'Spare tube', 'Lights', 'Gloves', '2 bottles'], pickleball: ['Court shoes', 'Paddle (or borrow one)', 'Water', 'Towel'] };
const packOf = e => e.prep?.pack || PACK[e.sport] || [];
// What a Playpal typed before (older drafts kept Bring as lines) or the sport's list, ticked.
const newPrep = (sport, o = {}) => ({ pack: o.pack ? String(o.pack).split('\n').map(x => x.trim()).filter(Boolean) : [...(PACK[sport] || [])], train: o.train || '', fuel: o.fuel || '', travel: o.travel || '' });
const PREP_HINT = {
  hiking: ['Two 3-hour hikes with hills in the month before', 'Real breakfast before 7. Phở stop on the way.', 'Night train to Lào Cai, sleep in Sa Pa the night before'],
  running: ['Three easy 5Ks a week; one at 5 am to get used to it', 'Banana and water before; breakfast together after', 'Meet at the lake gate; any Grab driver knows it'],
  cycling: ['An hour on a bike once or twice in the week before', 'Coffee before; two bottles on the bike', 'Start at the park in the centre; any taxi knows it'],
  pickleball: ['None needed: we rotate by level', 'Water and a snack; coffee together after', 'Courts behind the school; park on the street'] };
let prepEdit = null, prepKept = null; // the dashboard's Get ready sheet: { eid, p }; a sheet closed without Save or Cancel keeps its draft
const PACK_ITEM_MAX = 40; // one chip on one line at 395 px
const PREP_FIELDS = [['train', 'Train'], ['fuel', 'Eat and drink'], ['travel', 'Getting there']];
const curPrep = () => prepEdit ? prepEdit.p : app.prep;
function prepEditor(p, sport) {
  // Their list first, in the order players see it; then the sport's usual items and anything taken off this time.
  const more = [...new Set([...(PACK[sport] || []), ...(p.gone || [])])].filter(x => !p.pack.includes(x)), hint = PREP_HINT[sport] || PREP_HINT.hiking;
  const chip = (x, on) => `<button type="button" class="chip line" data-pk="${esc(x)}" aria-pressed="${on}">${on ? '' : '+ '}${esc(x)}</button>`;
  return `<div class="field"><span class="lab-t">Bring</span><div class="pk-chips">${p.pack.map(x => chip(x, true)).join('') || '<span class="small muted">Nothing yet: players see “Nothing special to bring”.</span>'}</div>
      ${more.length ? `<span class="hint" style="margin-top:12px">Tap to add</span><div class="pk-chips">${more.map(x => chip(x, false)).join('')}</div>` : ''}
      <div class="pk-add"><input id="pk-new" maxlength="${PACK_ITEM_MAX}" placeholder="Add your own" aria-label="Add something to bring" autocomplete="off"><button class="btn sm line" type="button" data-pkadd>Add</button></div><span class="hint">Tap a ticked item to take it off. Players tick these off on their trip page.</span></div>
    ${PREP_FIELDS.map(([k, l], i) => `<div class="field"><label for="pe-${k}">${l}</label><textarea id="pe-${k}" data-pe="${k}" rows="2" placeholder="${esc(hint[i])}">${esc(p[k] || '')}</textarea></div>`).join('')}`;
}
function prepDrawer() {
  const e = exp(prepEdit.eid);
  openDrawer(`<h2>Get ready notes</h2><p class="muted small" style="margin:0">${esc(e.title)}. Players see this on the page and on their trip page.</p>${prepEditor(prepEdit.p, e.sport)}
    <div class="acts-row"><button class="btn sun" type="button" data-prepsave>Save</button><button class="btn line" type="button" data-prepcancel>Cancel</button></div>`);
}
// After a redraw the focus goes back to the chip that was tapped, not the top of the page.
function prepRedraw(focus) { if (prepEdit) { const y = $('#drawer').scrollTop; prepDrawer(); $('#drawer').scrollTop = y; } else { keepApp(); render(); } if (focus) $(`[data-pk="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); }
const prepRows = e => PREP_FIELDS.map(([k, l]) => [l, e.prep?.[k]]).filter(([, v]) => v).map(([k, v]) => `<div class="prep-row"><b>${k}</b><p class="small">${esc(v)}</p></div>`).join('');
const prepBlock = (e, h) => e.prep ? `<h2 class="sec-t rv">Get ready with ${esc(h.name)}</h2><div class="panel rv prep"><div class="prep-row"><b>Bring</b>${packOf(e).length ? `<ul class="pk-chips">${packOf(e).map(x => `<li class="chip">${esc(x)}</li>`).join('')}</ul>` : '<p class="small">Nothing special: your Playpal has it covered.</p>'}</div>${prepRows(e)}</div>` : '';
function tripView(id) {
  const u = me(), q = db.requests.find(r => r.id === id);
  if (!u || !q || q.userId !== u.id) return gate('This trip page is for the player who booked it.', 'me', 'Your journey');
  const e = exp(q.expId), h = host(e.hostId), [date, time] = e.slots[q.slot], days = Math.ceil((new Date(date + 'T' + time) - Date.now()) / 864e5);
  if (q.status === 'cancelled') return `<div class="page"><div class="wrap" style="max-width:760px"><a class="link small" href="#me">← Your journey</a>
    <h1 class="t-page" style="margin-top:14px">You cancelled this seat.</h1><p class="muted">${esc(e.title)}, ${fmtDate(date)} · ${time}. ${q.refund ? esc(q.refund) : 'Nothing was charged.'} ${esc(h.name)} was told and the seat is open again.</p>
    <div class="acts-row" style="margin-top:22px"><a class="btn sun" href="#exp-${e.id}">Find another date</a><a class="btn line" href="#explore">See experiences</a></div></div></div>${footer()}`;
  const crew = db.requests.filter(r => r.expId === q.expId && r.slot === q.slot && r.status === 'confirmed' && r.userId !== u.id).map(r => db.users.find(x => x.id === r.userId)).filter(Boolean);
  const t = (db.threads || []).find(x => x.kind === 'booking' && x.expId === q.expId && x.slot === q.slot);
  const items = packOf(e), done = (q.packed || []).filter(x => items.includes(x));
  return `<div class="page"><div class="wrap" style="max-width:900px">
    <a class="link small" href="#me">← Your journey</a>
    <section class="trip-hero"><img src="${e.img}" alt=""><div><p class="hp-where">${fmtDate(date)} · ${time}</p><h1>${esc(e.title)}</h1><p class="countdown"><b>${Math.max(days, 0)}</b> ${days === 1 ? 'day' : 'days'} to go</p></div></section>
    <div class="dash">
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel"><h3>Meet</h3><p>${esc(e.meet || (e.city + ', the point ' + h.name + ' sends in the chat'))} at ${time}</p><p class="small muted">${h.name} makes the weather call the evening before. Moved for free, or refunded in full.</p>
          <div class="acts-row">${t ? `<a class="btn sm sun" href="#chat-${t.id}">Open the session chat</a>` : ''}<button class="btn sm line" type="button" data-ics="${q.id}">Add to calendar</button><button class="btn sm line" type="button" data-invtrip="${q.id}">Invite a friend</button></div><button class="link small" type="button" data-cancelrq="${q.id}">Cancel your seat</button></div>
        <div class="panel"><h3>Bring</h3>${items.length ? items.map(x => `<label class="pack"><input type="checkbox" data-pack="${q.id}" value="${esc(x)}" ${done.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('') + `<p class="tiny muted" id="packn" aria-live="polite">${done.length} of ${items.length} packed</p>` : `<p class="small muted">Nothing special to bring: ${esc(h.name)} has it covered.</p>`}</div>
        ${prepRows(e) ? `<div class="panel"><h3>From ${esc(h.name)}</h3>${prepRows(e)}</div>` : ''}
      </div>
      <div style="display:grid;gap:22px;align-content:start">
        <div class="panel"><h3>Your crew</h3><div class="pw">${face(h)}<div><b>${esc(h.name)}</b><span class="tiny muted">Your Playpal</span></div></div>
          ${crew.map(c => `<div class="pw">${face(c)}<div><a href="#player-${c.id}"><b>${esc(c.name.split(' ')[0])}</b></a><span class="tiny muted">${Object.entries(c.sports).map(([k, l]) => SPORT[k].name + ' ' + l.split(' ·')[0]).join(' · ')}</span></div></div>`).join('') || '<p class="small muted">You’re the first to book this date. Others show here when the Playpal confirms them.</p>'}</div>
        ${lineOf(e) || pinOf(e) ? `<div class="panel"><h3>${pinOf(e) ? 'The court' : 'The route'}</h3>${routeMap(e, 'trip-' + e.id, true)}${lineOf(e) ? `<button class="btn sm line" type="button" data-gpx="${e.id}">Send to your watch (GPX)</button>` : ''}</div>` : ''}
      </div>
    </div>
  </div></div>${footer()}`;
}
function icsFor(q) {
  const e = exp(q.expId), [d, t] = e.slots[q.slot], stamp = (d + 'T' + t).replace(/[-:]/g, '') + '00';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Playcay//Prototype//EN', 'BEGIN:VEVENT', 'UID:' + q.id + '@playcay.co', 'DTSTART:' + stamp, 'SUMMARY:' + e.title + ' with ' + host(e.hostId).name, 'LOCATION:' + e.city, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
const saved = u => u ? (u.saved ||= []) : [];
const heart = e => `<button class="heart" type="button" data-save="${e.id}" aria-pressed="${saved(me()).includes(e.id)}" aria-label="${saved(me()).includes(e.id) ? 'On your going list' : 'Want to go'}: ${esc(e.title)}">${ICON.go}</button>`;

/* ---------- Clips and reels (15-30 s, tied to an experience; no general feed: D025, D026) ---------- */
// One clip shows in three places: the experience, the poster's profile (Reels) and the host's page.
const CLIP_MAX_S = 30; // short enough to watch three in a row while deciding
const clipSrc = {}; // shortcut: uploaded video lives only for this visit (localStorage can't hold video); real storage comes with the backend
const clipsFor = f => (db.clips ||= []).filter(f).sort((a, b) => b.at.localeCompare(a.at));
const cmtCount = pid => $$(`[data-cmt="${pid}"]`).forEach(b => { b.querySelector('b')?.remove(); const n = db.comments.filter(m => m.post === pid).length; if (n) b.querySelector('span').insertAdjacentHTML('beforebegin', `<b>${n}</b>`); b.querySelector('span').textContent = n ? plural(n, 'comment') : 'Comment'; });
const who = id => host(id) || db.users.find(x => x.id === id);
const clipWho = c => who(c.by);
const canClip = e => { const u = me(); return !!u && (u.hostId === e.hostId || (u.history || []).some(x => x.exp === e.id)); };
const clipMedia = (c, cls = '') => (clipSrc[c.id] || c.src) ? `<video class="${cls}" src="${clipSrc[c.id] || c.src}#t=0.6" muted playsinline loop preload="metadata" aria-hidden="true"></video>` : `<img src="${c.poster}" alt="">`;
function clipRail(list, e) {
  if (!list.length && !(e && canClip(e))) return '';
  return `<div class="clips">${list.map(c => { const w = clipWho(c); return `<button class="clip" type="button" data-clip="${c.id}" aria-label="Play clip: ${esc(c.caption)}">
      ${clipMedia(c)}<span class="clip-play" aria-hidden="true"></span>${clipCount(c)}
      <span class="clip-cap"><b>${esc(c.caption)}</b><span>${face(w)}${esc((w?.name || '').split(' ')[0])} · ${c.kind === 'host' ? 'Playpal' : 'Played here'} · ${c.secs}s</span></span></button>`; }).join('')}
    ${e && canClip(e) ? `<button class="clip add" type="button" data-addclip="${e.id}"><span aria-hidden="true">+</span><b>Add your clip</b><span class="tiny">Up to ${CLIP_MAX_S} seconds</span></button>` : ''}</div>`;
}
// Profile reels: a grid, newest first, like a camera roll of where this person played.
function reelGrid(list) {
  return `<div class="reels">${list.map(c => `<button class="reel" type="button" data-clip="${c.id}" aria-label="Play reel: ${esc(c.caption)}">${clipMedia(c)}${clipCount(c)}<span class="reel-cap">${esc(exp(c.exp).city)}</span></button>`).join('')}</div>`;
}
// Tiles play muted while on screen, so a page of clips feels alive without a tap.
let clipIO;
function watchClips() {
  clipIO?.disconnect();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  clipIO = new IntersectionObserver(es => es.forEach(x => x.isIntersecting ? x.target.play().catch(() => {}) : x.target.pause()), { threshold: 0.6 });
  $$('.clip video, .reel video').forEach(v => clipIO.observe(v));
}
function clipViewer(id) {
  const c = db.clips.find(x => x.id === id), e = exp(c.exp), w = clipWho(c), src = clipSrc[c.id] || c.src, u = me();
  const followable = c.kind === 'host' || (u && playedWith(u).some(o => o.id === c.by));
  const talk = (db.comments ||= []).filter(m => m.clip === c.id);
  openDrawer(`<div class="clipview">${src ? `<video src="${src}" autoplay muted playsinline loop controls></video>` : `<img src="${c.poster}" alt="">`}</div>
    ${src ? '' : '<p class="tiny muted">The prototype keeps uploaded video for this visit only. The poster stays.</p>'}
    ${actBar({ key: 'clip:' + c.id, base: c.props, clip: c, exp: e, owner: c.by, viewer: true })}
    <h3>${esc(c.caption)}</h3>
    <div class="pw">${face(w)}<div><b>${esc((w?.name || '').split(' ')[0])}</b><span class="tiny muted">${c.kind === 'host' ? 'Leads this route' : 'Played this route'} · <a href="#exp-${e.id}" data-close>${esc(e.title)}</a></span></div>${followable && w?.id !== u?.id ? followBtn(w.id) : ''}</div>
    <section class="talk" id="talk" aria-label="Comments"><h3 class="t-panel">${talk.length ? talk.length + (talk.length === 1 ? ' comment' : ' comments') : 'Ask about this route'}</h3>
      ${talk.map(m => { const p = who(m.by), isHost = m.by === e.hostId; return `<div class="cmt">${face(p)}<div><b>${esc((p?.name || '').split(' ')[0])}</b>${isHost ? '<span class="lvl-tag ok">Playpal</span>' : ''}<p>${esc(m.text)}</p></div></div>`; }).join('')}
      ${u ? `<form id="cmtForm" data-clip="${c.id}" class="cmt-form"><label class="sr" for="cm-t">Comment</label><input id="cm-t" maxlength="300" required placeholder="${talk.length ? 'Add a comment' : 'Pace, gear, what to bring…'}" autocomplete="off"><button class="btn sm sun" type="submit">Send</button></form>` : `<a class="btn sm line" href="#join" data-close>Make a profile to comment</a>`}
      <p class="tiny muted">${esc(host(e.hostId).name)} answers here. Phone numbers and links are hidden: book through Playcay. <button class="link tiny" type="button" data-clipreport>Report this clip</button></p>
    </section>
    <a class="btn sun" href="#exp-${e.id}" data-close style="justify-self:start">See dates</a>`);
}
function clipDrawer(ex) {
  const e = exp(ex);
  openDrawer(`<p class="hp-where">${esc(e.title)}</p><h2>Add a clip</h2>
    <form id="clipForm" data-exp="${e.id}" style="display:grid;gap:18px">
      <div class="field"><label for="cl-v">Video, up to ${CLIP_MAX_S} seconds</label><input id="cl-v" type="file" accept="video/*" required><span class="hint">Shot on the day. Faces of other players only with their OK.</span></div>
      <div class="field"><label for="cl-c">Caption</label><input id="cl-c" maxlength="80" required placeholder="What it felt like, in a line"></div>
      <div class="acts-row"><button class="btn sun" type="submit">Post clip</button><button class="btn line" type="button" data-close>Cancel</button></div>
    </form>`);
}
// Reads the length and a poster frame (shrunk to 320 px wide) from the chosen video.
function readClip(file) {
  return new Promise((ok, no) => {
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    v.onerror = () => no(new Error('unreadable'));
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.5, v.duration / 2); };
    v.onseeked = () => { const k = 320 / v.videoWidth, cv = document.createElement('canvas'); cv.width = 320; cv.height = Math.round(v.videoHeight * k);
      cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); ok({ url, secs: Math.round(v.duration), poster: cv.toDataURL('image/jpeg', 0.7) }); };
  });
}
async function saveClip(f) {
  const u = me(), e = exp(f.dataset.exp), file = $('#cl-v', f).files[0];
  let v; try { v = await readClip(file); } catch { return toast('That video didn’t open. Try an MP4 or MOV from your phone.'); }
  if (v.secs > CLIP_MAX_S + 2) { URL.revokeObjectURL(v.url); return toast(`That clip is ${v.secs} seconds. Trim it to ${CLIP_MAX_S} or less and try again.`); }
  const id = 'c' + Date.now().toString(36), isHost = u.hostId === e.hostId;
  db.clips.push({ id, exp: e.id, by: isHost ? e.hostId : u.id, kind: isHost ? 'host' : 'player', poster: v.poster, caption: $('#cl-c', f).value.trim(), secs: Math.max(v.secs, 1), at: new Date().toISOString().slice(0, 10) });
  clipSrc[id] = v.url; save(); closeDrawer(); render(); toast('Clip posted on ' + e.title + '.');
}

/* ---------- Follow: hosts, and people you played with ---------- */
const follows = u => u ? (u.follows ||= []) : [];
const followers = id => db.users.filter(x => (x.follows || []).includes(id)).length;
const followBtn = (id, dark) => { const on = follows(me()).includes(id); return `<button class="btn sm ${dark ? 'ghost' : on ? 'line' : ''} follow" type="button" data-follow="${id}" aria-pressed="${on}">${on ? 'Following' : 'Follow'}</button>`; };
function followingPanel(u) {
  const list = follows(u).map(id => host(id) ? { h: host(id) } : { p: db.users.find(x => x.id === id) }).filter(x => x.h || x.p);
  if (!list.length) return `<div class="panel"><h3>Following</h3><p class="small muted">Follow a Playpal to hear the day they open a date, and the people you played with to see where they go next.</p><a class="btn sm line" href="#explore" style="justify-self:start">Find a Playpal</a></div>`;
  const today = new Date().toISOString().slice(0, 10);
  return `<div class="panel"><h3>Following</h3>${list.map(({ h, p }) => {
    if (h) { const nx = db.experiences.filter(e => e.hostId === h.id).flatMap(e => e.slots.filter(x => x[0] >= today && x[3] < x[2]).map(x => [x[0], e])).sort((a, b) => a[0].localeCompare(b[0]))[0];
      return `<div class="pw">${face(h)}<div><a href="#playpal-${h.id}"><b>${esc(h.name)}</b></a><span class="tiny muted">${nx ? `Next: <a href="#exp-${nx[1].id}">${fmtDate(nx[0])}, ${esc(nx[1].title)}</a>` : 'No open dates. We tell you when one opens.'}</span></div></div>`; }
    const go = db.requests.filter(r => r.userId === p.id && r.status === 'confirmed').map(r => [exp(r.expId), exp(r.expId).slots[r.slot][0]]).filter(([, d]) => d >= today).sort((a, b) => a[1].localeCompare(b[1]))[0];
    return `<div class="pw">${face(p)}<div><a href="#player-${p.id}"><b>${esc(p.name.split(' ')[0])}</b></a><span class="tiny muted">${go ? `Going: <a href="#exp-${go[0].id}">${esc(go[0].title)}, ${fmtDate(go[1])}</a>` : 'No trip booked yet'}</span></div></div>`; }).join('')}</div>`;
}

/* ---------- Interactions: one action bar for clips and played sessions ---------- */
// Own icons, drawn from the brand: a sole for props (like a stamp of the foot), the doorway for "want to go".
const ICON = {
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>',
  props: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M12 2.6c3.1 0 5.1 2.7 5.1 6.3 0 2.7-1 4.3-1.6 6.2-.5 1.6-.3 3.3-.3 4.5 0 1.5-1.4 2.6-3.2 2.6s-3.2-1.1-3.2-2.6c0-1.7.3-3-.4-5C7.8 12.8 6.9 11.4 6.9 8.9c0-3.6 2-6.3 5.1-6.3z"/><path d="M9.6 6.8h4.8M9.2 9.4h5.6M9.8 12h4.4M10.6 18.6h2.8"/></svg>',
  go: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M6.5 21V10.5a5.5 5.5 0 0 1 11 0V21z"/><path d="M3 21h18M10 15.5h6M13.5 13l2.5 2.5-2.5 2.5"/></svg>',
  talk: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M4 5.5h16v10.5H10l-4.5 3.8V16H4z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path class="fill" d="M12 21.5s-6.5-5.9-6.5-11a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.2"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13.5V20h14v-6.5"/></svg>',
};
// Four reactions for people who play outside, each one thing at a glance; you pick one, tap it again to take it back.
const REACT = [
  ['epic', 'Epic', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M2.5 20.5 9 9.5l3.3 5.2 2.4-3.6 6.8 9.4z"/><path d="M14.7 11.1V3.4l4.3 1.7-4.3 1.7"/></svg>'],
  ['high5', 'High five', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M8 12.5V5.6a1.4 1.4 0 0 1 2.8 0v5.2-6.7a1.4 1.4 0 0 1 2.8 0v6.7-5.6a1.4 1.4 0 0 1 2.8 0v7.1-3.8a1.4 1.4 0 0 1 2.8 0v5.9c0 4-2.8 7-6.6 7-2.7 0-4.3-1.3-5.8-3.5l-2.7-4a1.4 1.4 0 0 1 2.3-1.6z"/><path d="M3 6.5 5 8M2.5 10.5H5"/></svg>'],
  ['been', 'Been there', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="fill" d="M8 2.6c1.8 0 2.8 2.1 2.8 4.7S9.7 12.2 8 12.2 5.2 9.9 5.2 7.3 6.2 2.6 8 2.6zM16 8.6c1.8 0 2.8 2.1 2.8 4.7s-1.1 4.9-2.8 4.9-2.8-2.3-2.8-4.9 1-4.7 2.8-4.7z"/><path d="M6.4 15.2h3.2M14.4 21.2h3.2"/></svg>'],
  ['respect', 'Respect', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle class="fill" cx="12" cy="15.2" r="5.6"/><path d="M8.3 2.8h7.4l-2.2 7M8.3 2.8l2.2 7M12 12.7l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/></svg>'],
];
const RK = k => REACT.find(r => r[0] === k);
// Props given before reactions existed count as High fives.
const reactsOf = key => { const o = { ...((db.reacts ||= {})[key] || {}) }; (db.props?.[key] || []).forEach(id => o[id] ||= 'high5'); return o; };
function reactSum(key, base = 0) {
  const n = {}; Object.values(reactsOf(key)).forEach(k => n[k] = (n[k] || 0) + 1); if (base) n.high5 = (n.high5 || 0) + base;
  return { total: Object.values(n).reduce((a, b) => a + b, 0), top: REACT.filter(r => n[r[0]]).sort((a, b) => n[b[0]] - n[a[0]]).slice(0, 3) };
}
const clipCount = c => `<span class="clip-n">${RK('high5')[2]}${reactSum('clip:' + c.id, c.props).total}</span>`;
// Pick, change or take back one reaction, then redraw that action bar.
function pickReact(t, key, k) {
  const u = me(), o = ((db.reacts ||= {})[key] ||= {}), was = reactsOf(key)[u.id];
  if (db.props?.[key]) db.props[key] = db.props[key].filter(x => x !== u.id);
  was === k ? delete o[u.id] : o[u.id] = k;
  const pid = key.startsWith('post:') && key.slice(5), po = pid && db.posts.find(x => x.id === pid);
  if (po && !was && po.by !== (u.hostId || u.id)) { const al = db.alerts ||= [], old = al.find(a => a.react === key && !a.read), n = Object.keys(reactsOf(key)).length;
    if (old) al.splice(al.indexOf(old), 1);
    al.push({ id: 'a' + Date.now().toString(36), react: key, ...(db.users.some(x => x.id === po.by) ? { user: po.by } : { host: po.by }), text: n > 1 ? `${u.name.split(' ')[0]} and ${plural(n - 1, 'other')} reacted to your post` : `${u.name.split(' ')[0]} reacted ${RK(k)[1]} to your post`, href: '#post-' + pid, at: new Date().toISOString().slice(0, 10) }); }
  save();
  const bar = t.closest('.acts'); bar.outerHTML = actBar(JSON.parse(bar.dataset.args));
  const nb = $(`[data-react="${key}"]`); nb?.focus(); if (was !== k) nb?.classList.add('pop');
}
// Hold a lit reaction to change it; a plain tap takes it back.
let reactHold;
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-react]'), u = me(); if (!b || !u || !reactsOf(b.dataset.react)[u.id]) return; clearTimeout(reactHold); reactHold = setTimeout(() => { b.dataset.lp = 1; b.click(); }, REACT_HOLD_MS); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, () => clearTimeout(reactHold), true));
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-react]')) e.preventDefault(); });
const REACT_HOLD_MS = 450; // the usual long-press length on phones
function actBar(a) {
  const { key, base = 0, owner = null, post = null } = a, clip = a.clip && (typeof a.clip === 'string' ? db.clips.find(c => c.id === a.clip) : a.clip), e = a.exp && (typeof a.exp === 'string' ? exp(a.exp) : a.exp);
  const u = me(), mine = !!u && !!owner && (owner === u.id || owner === u.hostId), my = u && reactsOf(key)[u.id], s = reactSum(key, base);
  const args = esc(JSON.stringify({ key, base, owner, post, own: a.own, clip: clip?.id, exp: e?.id, viewer: a.viewer })), cm = post ? (db.comments || []).filter(m => m.post === post).length : 0;
  return `<div class="acts" role="group" aria-label="Reactions" data-args="${args}">
    ${s.total ? `<button class="rsum" type="button" data-rwho="${key}" data-rbase="${base}" aria-label="${plural(s.total, 'reaction')}. See who">${s.top.map(r => `<i class="rk">${r[2]}</i>`).join('')}<b>${s.total}</b></button>` : ''}
    ${mine ? '' : `<span class="rwrap"><button class="act react${my ? ' on' : ''}" type="button" data-react="${key}" aria-expanded="false" aria-haspopup="true"${my ? ` aria-label="${RK(my)[1]}: tap to take it back, hold to change"` : ''}>${RK(my || 'high5')[2]}<span>${my ? RK(my)[1] : 'React'}</span></button></span>`}
    ${post ? `<button class="act" type="button" data-cmt="${post}" aria-expanded="false">${ICON.talk}${cm ? `<b>${cm}</b>` : ''}<span class="sr">${cm ? plural(cm, 'comment') : 'Comment'}</span></button>` : ''}
    ${clip ? (n => `<button class="act" type="button" ${a.viewer ? 'data-talk' : `data-clip="${clip.id}"`}>${ICON.talk}${n ? `<b>${n}</b>` : ''}<span class="sr">${n ? plural(n, 'question') : 'Ask about this'}</span></button>`)((db.comments || []).filter(m => m.clip === clip.id).length) : ''}
    ${e && !(u && db.requests.some(r => r.expId === e.id && r.userId === u.id && !['declined', 'cancelled'].includes(r.status))) ? `<button class="act go" type="button" data-save="${e.id}" aria-pressed="${saved(u).includes(e.id)}">${ICON.go}<span>${saved(u).includes(e.id) ? 'Going list' : 'Want to go'}</span></button>` : ''}
    ${post ? `<button class="act" type="button" data-sharepost="${post}" aria-label="Share">${ICON.share}</button>` : ''}
    ${clip ? `<button class="act" type="button" data-clipshare="${clip.id}" aria-label="Share">${ICON.share}</button>` : ''}
  </div>`;
}
function cmtBox(pid, all = false) {
  const list = (db.comments || []).filter(m => m.post === pid), show = all ? list : list.slice(-2), u = me(), myId = u && (u.hostId || u.id), owns = !!u && db.posts.some(p => p.id === pid && (p.by === u.id || p.by === u.hostId));
  return `<div class="pcmts" id="cm-${pid}">${list.length > show.length ? `<button class="link small" type="button" data-cmall="${pid}">See all ${list.length} comments</button>` : ''}
    ${show.map(m => { const a = who(m.by); return `<div class="pcmt">${face(a)}<div><b>${esc(a?.name || 'Player')}</b> <span class="tiny muted">${fmtDate(m.at)}</span><p>${esc(m.text)}</p></div>${u && (m.by === myId || m.by === u.id || owns) ? `<button class="link tiny" type="button" data-cmdel="${m.id}">Delete</button>` : u ? `<button class="link tiny" type="button" data-report="comment">Report</button>` : ''}</div>`; }).join('') || '<p class="muted small">No comments yet. Ask about the route or say well done.</p>'}
    ${u ? `<form class="cm-new" data-cmform="${pid}"><input name="t" maxlength="300" placeholder="Add a comment" aria-label="Add a comment" autocomplete="off"><button class="btn sm sun" type="submit">Send</button></form>` : `<button class="btn sm line" type="button" data-cmjoin="${pid}">Make your profile to comment</button>`}</div>`;
}
const placeHref = (uid, city) => `#place-${uid}~${encodeURIComponent(city)}`;
async function shareLink(path, note) {
  const url = 'https://playcay.co/#' + path;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { return await navigator.share({ url }); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied. ' + note); } catch { toast('Copy this link: ' + url); }
}

/* ---------- Host tiers: what a host gets for hosting well ---------- */
// Thresholds mirror what players feel: enough sessions to trust, rating, quick replies, people coming back.
const TIERS = [
  { name: 'New Playpal', rate: 0.20, need: [], perk: 'Playcay takes 20%. Paid 3 days after each session.' },
  { name: 'Trusted Playpal', rate: 0.18, need: [['sessions', 10, 'sessions led'], ['rating', 4.7, 'rating or more'], ['reply', 2, 'hour usual reply or less']], perk: 'Playcay takes 18%. Higher in search, paid the next morning.' },
  { name: 'Top Playpal', rate: 0.16, need: [['sessions', 40, 'sessions led'], ['rating', 4.85, 'rating or more'], ['repeat', 30, '% of players come back']], perk: 'Playcay takes 16%. Your reels open the home page, first look at demand.' },
];
function hostTier(h) {
  const v = { sessions: h.sessions, rating: hostRating(h), reply: parseFloat(h.track?.reply) || 24, repeat: h.track?.repeat || 0 };
  const ok = ([k, x]) => k === 'reply' ? v[k] <= x : v[k] >= x;
  let i = 0; while (i + 1 < TIERS.length && TIERS[i + 1].need.every(ok)) i++;
  return { i, v, ok };
}
function tierCard(h) {
  const { i, v, ok } = hostTier(h), next = TIERS[i + 1];
  const needs = list => list.map(n => { const [k, x, l] = n, pct = Math.max(0, Math.min(100, k === 'reply' ? (v[k] <= x ? 100 : x / v[k] * 100) : v[k] / x * 100)); return `<div class="need"><span class="small">${ok(n) ? '✓ ' : ''}${x}${k === 'repeat' ? '' : ' '}${l}</span><span class="tiny muted">now ${k === 'reply' ? v[k] + ' h' : v[k]}</span><i style="--p:${pct}%"></i></div>`; }).join('');
  return `<div class="panel tier"><div class="tier-h"><span class="tier-badge t${i}">${ICON.props}</span><div><span class="tiny muted">Your level</span><b>${TIERS[i].name}</b></div></div><p class="small">${TIERS[i].perk}</p>
    ${next ? `<p class="tiny muted" style="margin-top:6px">To reach <b>${next.name}</b>: ${next.perk}</p>${needs(next.need)}` : `<p class="tiny muted" style="margin-top:6px">To keep it, checked every month on the last 90 days:</p>${needs(TIERS[i].need)}`}<p class="tiny muted" style="margin-top:8px">Only sessions booked on Playcay count.</p></div>`;
}

/* ---------- Money lines: what the player pays, what the host receives (ECONOMICS v4) ---------- */
function payout(h, r) {
  const e = exp(r.expId), tier = TIERS[hostTier(h).i], [wh, whLabel] = TAX_WH[e.country] || TAX_WH.VN;
  const add = e.addons.filter(a => r.addons.includes(a.id)).reduce((n, a) => n + a.price, 0);
  const cut = e.price * tier.rate + add * ADDON_RATE, tax = (e.price + add) * wh, d = new Date(e.slots[r.slot][0] + 'T12:00:00');
  d.setDate(d.getDate() + (hostTier(h).i ? 1 : 3));
  return { e, r, add, tier, cut, tax, whLabel, net: e.price + add - cut - tax, on: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
}
function payoutPanel(list) {
  if (!list.length) return `<div class="panel"><h3>Payouts</h3><p class="small muted">Confirm a player and their payout shows here: your price, Playcay’s share, the tax we pay for you, and the day it lands.</p></div>`;
  return `<div class="panel"><h3>Payouts</h3>${list.map(p => { const pl = db.users.find(x => x.id === p.r.userId); return `<div class="payout"><b class="small">${esc(pl?.name.split(' ')[0] || 'Player')} · ${fmtDate(p.e.slots[p.r.slot][0])}</b>
    <div class="row small"><span>Your price</span><span>${usd(p.e.price)}</span></div>${p.add ? `<div class="row small"><span>Gear hire</span><span>${usd(p.add)}</span></div>` : ''}
    <div class="row small"><span>Playcay ${Math.round(p.tier.rate * 100)}% (${p.tier.name})</span><span>−${usd(p.e.price * p.tier.rate)}</span></div>${p.add ? `<div class="row small"><span>Playcay 15% of gear hire</span><span>−${usd(p.add * ADDON_RATE)}</span></div>` : ''}
    <div class="row small"><span>Tax paid for you (${p.whLabel})</span><span>−${usd(p.tax)}</span></div>
    <div class="row"><b>You receive on ${p.on}</b><b>${usd(p.net)}</b></div></div>`; }).join('')}
    <button class="link small" type="button" data-taxdoc>Yearly tax statement</button></div>`;
}
function takeHome() {
  const p = +app.price, [wh] = TAX_WH[app.country] || TAX_WH.VN;
  if (!p) return 'Players pay your price plus Playcay’s service fee on its own line.';
  if (p < MIN_PRICE) return `Sessions for travellers start at $${MIN_PRICE}.`;
  return `Players pay ${usd(p)} + ${usd(svcFee(p))} service fee. As a New Playpal you receive ${usd(p * (1 - TIERS[0].rate - wh))}, after Playcay 20% and the ${Math.round(wh * 1000) / 10}% tax we pay for you.`;
}
// The policy table below, for one seat: 7+ days everything, 7 days to 48 hours half, under 48 hours nothing.
function refundLine([date, time]) {
  const days = (new Date(date + 'T' + time) - Date.now()) / 864e5;
  return days >= 7 ? 'You get everything back.' : days >= 2 ? 'You get 50% of the session price back.' : 'It’s under 48 hours, so nothing comes back; the Playpal is paid.';
}
function policyDrawer() {
  openDrawer(`<h2>Cancellation policy</h2><p class="small muted">The same for every session. The service fee covers secure payment, support and your session cover.</p>
    <table class="policy"><thead><tr><th>When</th><th>You get back</th></tr></thead><tbody>${[
      ['You cancel 7 days or more before', 'Everything'],
      ['You cancel 7 days to 48 hours before', '50% of the session price'],
      ['Under 48 hours, or you don’t show', 'Nothing; the Playpal is paid'],
      ['Bad weather, or under the Playpal’s minimum 48 hours before', 'Moved for free, or everything back'],
      ['The Playpal cancels for another reason', 'Everything; it shows on their record'],
    ].map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('')}</tbody></table>`);
}

/* ---------- Host planner: demand first, then dates in one go ---------- */
const MIN_PLAYERS_HOURS = 48; // below the minimum this long before, players are moved for free or refunded
const monthName = m => new Date(m + '-15').toLocaleDateString('en-US', { month: 'short' });
function demandBox(e) {
  const d = db.demand?.[e.sport + '-' + e.country]; if (!d) return '';
  const max = Math.max(...Object.values(d)), best = Object.entries(d).sort((a, b) => b[1] - a[1])[0];
  return `<div class="demand"><p class="small"><b>${best[1]} players</b> have a ${SPORT[e.sport].name.toLowerCase()} trip to ${e.country === 'VN' ? 'Vietnam' : 'Mexico'} in ${new Date(best[0] + '-15').toLocaleDateString('en-US', { month: 'long' })}. Open dates where they are.</p>
    <div class="bars">${Object.entries(d).map(([m, n]) => `<button type="button" data-month="${m}" style="--h:${Math.round(n / max * 100)}%" aria-label="${monthName(m)}: ${n} players"><i></i><b>${n}</b><span>${monthName(m)}</span></button>`).join('')}</div></div>`;
}
function planDates() {
  const first = $('#s-d')?.value, n = +($('#s-r')?.value || 1);
  if (!first) return [];
  return Array.from({ length: n }, (_, i) => { const d = new Date(first + 'T12:00'); d.setDate(d.getDate() + 7 * i); return d.toISOString().slice(0, 10); });
}
const planPreview = () => { const ds = planDates(); return ds.length ? `${ds.length === 1 ? 'One date' : ds.length + ' dates'}: ${ds.map(fmtDate).join(', ')}` : ''; };

// Want to go and who you know, in one row above the dates: the count is the players who saved it, you included.
function wantRow(e, u) {
  const on = saved(u).includes(e.id), n = (e.saves || 0) + (on ? 1 : 0);
  const inv = u && (db.invites ||= []).filter(x => x.to === u.id && x.exp === e.id).pop(), by = inv && db.users.find(x => x.id === inv.from);
  const fr = u && !by && db.users.find(o => o.id !== u.id && (follows(u).includes(o.id) || playedWith(u).includes(o)) && db.requests.some(r => r.expId === e.id && r.userId === o.id && !['declined', 'cancelled'].includes(r.status)));
  const who = by ? `<p class="bk-who small">${face(by)}<span><b>${esc(by.name.split(' ')[0])}</b> invited you to ${fmtDate(e.slots[inv.slot][0])} · ${e.slots[inv.slot][1]}.</span></p>`
    : fr ? `<p class="bk-who small">${face(fr)}<span><b>${esc(fr.name.split(' ')[0])}</b>, ${follows(u).includes(fr.id) ? 'who you follow' : 'who you played with'}, is going.</span></p>` : '';
  return `${who}<button class="want" type="button" data-save="${e.id}" aria-pressed="${on}">${ICON.go}<span>${on ? 'On your going list' : 'Want to go'}</span>${n ? `<span class="muted">${plural(n, 'player')}</span>` : ''}</button>`;
}
// Invites go to people who follow each other (founder 2026-12-18, D034): an inbox update, not a chat (D022 holds).
const mutuals = u => db.users.filter(o => o.id !== u.id && follows(u).includes(o.id) && follows(o).includes(u.id));
let invCtx = {};
function inviteDrawer(eid, q = '', lock = null) {
  invCtx = { eid, lock }; if (lock != null) pick.slot = lock;
  const u = me(), e = exp(eid), open = e.slots.map((s, i) => [s, i]).filter(([s, i]) => lock != null ? i === lock : s[2] - s[3] > 0);
  if (!open.length) return toast('Both dates are full. Join the waitlist, then invite a friend when a seat opens.');
  if (!open.some(([, i]) => i === pick.slot)) pick.slot = open[0][1];
  const sent = db.invites.filter(x => x.from === u.id && x.exp === eid && x.slot === pick.slot).map(x => x.to);
  const going = id => db.requests.some(r => r.expId === eid && r.slot === pick.slot && r.userId === id && !['declined', 'cancelled'].includes(r.status));
  const all = mutuals(u), list = all.filter(o => norm(o.name).includes(norm(q)));
  openDrawer(`<h2>Invite a friend</h2><p class="muted small" style="margin:0">${esc(e.title)}, with ${esc(host(e.hostId).name)}</p>
    ${open.length > 1 ? `<div class="acts-row">${open.map(([s, i]) => `<button class="chip line" type="button" data-invslot="${i}" aria-pressed="${i === pick.slot}">${fmtDate(s[0])} · ${s[1]}</button>`).join('')}</div>` : `<p class="small" style="margin:0"><b>${fmtDate(e.slots[pick.slot][0])} · ${e.slots[pick.slot][1]}</b></p>`}
    ${all.length ? `<div class="search" style="margin:0"><input id="inv-q" type="search" value="${esc(q)}" placeholder="Search people you follow" aria-label="Search people you follow" autocomplete="off" data-exp="${eid}"></div>
    <div class="ivt-list">${list.map(o => `<div class="ivt-row">${face(o)}<span><b>${esc(o.name)}</b><span class="tiny muted">${esc(o.home)}</span></span>${going(o.id) ? '<span class="lvl-tag ok">Going</span>' : sent.includes(o.id) ? '<span class="lvl-tag">Invited</span>' : `<button class="btn sm sun" type="button" data-invto="${o.id}" data-exp="${eid}">Invite</button>`}</div>`).join('') || `<p class="small muted">Nobody called “${esc(q)}” among the people who follow you back.</p>`}</div>`
    : `<p class="small muted">You can invite people you follow who follow you back. Follow a friend from their profile, or send them a link.</p>`}
    <button class="btn line" type="button" data-invlink="${eid}">Copy an invite link</button>
    <p class="tiny muted" style="margin:0">Your friend sees the date in their inbox and requests their own seat. ${esc(host(e.hostId).name)} checks each player’s level.</p>`);
  const i = $('#inv-q'); if (i && q) { i.focus(); i.setSelectionRange(q.length, q.length); }
}
/* ---------- Bring a friend ---------- */
const inviteCard = u => `<div class="panel invite"><h3>Bring a friend</h3><p class="small">When a friend plays their first session, you both get first pick of seats for a month, before dates go public.</p><button class="btn sm sun" type="button" data-invite>Copy your invite link</button></div>`;

/* ---------- Edit profile ---------- */
function editDrawer() {
  const u = me();
  openDrawer(`<h2>Edit profile</h2>
    <form id="editForm" style="display:grid;gap:18px">
      <div class="field"><label for="ep-ph">Photo</label><input id="ep-ph" type="file" accept="image/*">${u.photo ? `<label class="tiny"><input type="checkbox" id="ep-rmph"> Remove my photo</label>` : '<span class="hint">Playpals confirm players with a photo first.</span>'}</div>
      <div class="two"><div class="field"><label for="ep-n">Name</label><input id="ep-n" required maxlength="60" value="${esc(u.name)}"></div><div class="field"><label for="ep-h">Home city</label><input id="ep-h" maxlength="60" value="${esc(u.home || '')}"></div></div>
      <fieldset class="field"><legend class="lab">Sports and levels</legend>${Object.entries(SPORT).map(([k, sp]) => `<div class="row"><label for="ep-s-${k}">${sp.name}${u.checked?.[k] ? ' <span class="lvl-tag ok">Checked by Playpal</span>' : ''}</label><select id="ep-s-${k}" data-sp="${k}"><option value="">I don’t play</option>${sp.scale.map(l => `<option ${u.sports[k] === l || u.sports[k]?.startsWith(l + ' ') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`).join('')}
        <span class="hint">Change a level a Playpal checked and it shows as self-declared until your next session.</span></fieldset>
      <fieldset class="field"><legend class="lab">Trips</legend>${u.trips.map((t, i) => `<label class="row"><span>${FLAG[t.country]} · ${t.month ? new Date(t.month + '-15').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Dates open'}</span><span class="tiny"><input type="checkbox" data-rmtrip="${i}"> Remove</span></label>`).join('')}
        <div class="two"><select id="ep-tc" aria-label="Country"><option value="">Add a trip…</option>${Object.entries(FLAG).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select><input id="ep-tm" type="month" min="2027-01" aria-label="Month"></div>
        <span class="hint">We alert you when a Playpal opens a date in your sport and month.</span></fieldset>
      ${u.strava ? `<label class="tiny"><input type="checkbox" id="ep-rmst"> Unlink my Strava</label>` : ''}
      <div class="locked small"><b>Kept as played</b><span class="muted">Your sessions, Playpals’ notes and passport stamps can’t be edited, so Playpals can trust them. Something wrong?</span><button class="link small" type="button" data-report="profile">Report it</button></div>
      <div class="acts-row"><button class="btn sun" type="submit">Save</button><button class="btn line" type="button" data-close>Cancel</button></div>
      <div class="danger small"><button class="link small" type="button" data-export>Download my data</button><button class="link small" type="button" data-delacct>Delete my account</button></div>
    </form>`);
}
function shrinkPhoto(file, max = 320) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onerror = no; r.onload = () => { const im = new Image(); im.onerror = no; im.onload = () => {
    const c = document.createElement('canvas'), k = max / Math.max(im.width, im.height, max); c.width = im.width * k; c.height = im.height * k;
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
  if (!Object.keys(sports).length) return toast('Keep at least one sport, so Playpals can match you.');
  u.sports = sports;
  const rm = $$('[data-rmtrip]', f).filter(x => x.checked).map(x => +x.dataset.rmtrip);
  u.trips = u.trips.filter((_, i) => !rm.includes(i));
  if ($('#ep-tc', f).value) u.trips.push({ country: $('#ep-tc', f).value, month: $('#ep-tm', f).value || null });
  if ($('#ep-rmst', f)?.checked) u.strava = null;
  save(); closeDrawer(); render(); toast(relevel ? 'Saved. Your changed level shows as self-declared until a Playpal checks it.' : 'Saved. Playpals see the new profile on your next request.');
}

/* ---------- Memories: one post, one place, the whole passport ---------- */
const longDate = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
// Every place a player played (a stamp) or checked in a post: visits newest first, posts, sports, a cover photo.
function placesOf(u) {
  const m = new Map(), at = c => m.get(c) || m.set(c, { city: c, visits: [], posts: [] }).get(c);
  (u.history || []).forEach(x => { const e = exp(x.exp); if (e) at(e.city).visits.push(x); });
  (u.stamps || []).forEach(([, c]) => at(c));
  userFeed(u).forEach(p => p.place && at(p.place).posts.push(p));
  m.forEach(pl => { pl.visits.sort((a, b) => b.date.localeCompare(a.date)); const e = db.experiences.find(x => x.city === pl.city);
    pl.cc = e?.country; pl.sports = [...new Set(pl.visits.map(v => SPORT[exp(v.exp).sport].name))];
    pl.cover = [...pl.posts].sort((a, b) => !!b.day - !!a.day).flatMap(p => p.imgs || (p.img ? [p.img] : []))[0] || e?.img; });
  return [...m.values()].sort((a, b) => (b.visits[0]?.date || b.posts[0]?.at || '').localeCompare(a.visits[0]?.date || a.posts[0]?.at || ''));
}
const placeCards = u => placesOf(u).map(pl => `<a class="pc-card rv" href="${placeHref(u.id, pl.city)}"><img src="${pl.cover}" alt="" loading="lazy"><div><b>${esc(pl.city)}</b><span class="tiny muted">${[FLAG[pl.cc], pl.visits.length ? plural(pl.visits.length, 'visit') : 'Memory', ...pl.sports].filter(Boolean).join(' · ')}</span></div></a>`).join('');
function passportView(uid) {
  const u = db.users.find(x => x.id === uid); if (!u) return notFound();
  const mine = me()?.id === u.id, first = esc(u.name.split(' ')[0]), pls = placesOf(u), cc = new Set(pls.map(p => p.cc).filter(Boolean));
  return `<div class="page"><div class="wrap" style="max-width:980px"><a class="link small" href="${mine ? '#me' : `#player-${u.id}`}">← ${mine ? 'Your journey' : first}</a>
    <div class="page-head"><div><h1 class="t-page">${mine ? 'Your passport' : first + '’s passport'}</h1><p class="muted">${plural(pls.length, 'place')} · ${cc.size} ${cc.size === 1 ? 'country' : 'countries'} · ${plural((u.history || []).length, 'session')}</p></div>
      ${pls.length ? `<button class="btn sm line" type="button" data-sharepassport="${u.id}">Share ${mine ? 'your' : 'this'} passport</button>` : ''}</div>
    ${pls.length ? `<div class="pc-grid">${placeCards(u)}</div><p class="tiny muted" style="margin-top:14px">Tap a place for every visit, the Playpal’s note and the posts from there.</p>`
      : `<div class="panel"><p>${mine ? 'Your passport fills up as you play: each session stamps its place, and each post you check in keeps a memory there.' : first + ' hasn’t played a session yet.'}</p><a class="btn sm sun" href="#explore" style="justify-self:start">Find a date</a></div>`}
  </div></div>${footer()}`;
}
function placeView(arg) {
  const [uid, enc] = arg.split('~'), city = decodeURIComponent(enc || ''), u = db.users.find(x => x.id === uid); if (!u) return notFound();
  const mine = me()?.id === u.id, first = esc(u.name.split(' ')[0]), pl = placesOf(u).find(p => p.city === city), here = db.experiences.find(e => e.city === city);
  const back = `<a class="link small" href="#passport-${u.id}">← ${mine ? 'Your' : first + '’s'} passport</a>`;
  if (!pl) return `<div class="page"><div class="wrap" style="max-width:860px">${back}<div class="page-head"><div><h1 class="t-page">${esc(city)}</h1><p class="muted">${mine ? 'No memories here yet. Play a session or check in a post here and it shows up.' : 'Nothing shared from here yet.'}</p></div></div>${here ? `<a class="btn sun" href="#exp-${here.id}">Play in ${esc(city)}</a>` : ''}</div></div>${footer()}`;
  const tied = new Set(), visits = pl.visits.map(v => { const e = exp(v.exp), h = host(v.host), ps = pl.posts.filter(p => p.exp === v.exp && p.day === v.date); ps.forEach(p => tied.add(p.id));
    return `<li class="visit rv"><time>${longDate(v.date)}</time><div class="panel"><b>${SPORT[e.sport].name} · <a href="#exp-${e.id}">${esc(e.title)}</a></b><span class="small muted">with ${esc(h.name)}, who wrote:</span><blockquote>“${esc(v.note)}”</blockquote></div>${ps.length ? `<div class="feed">${ps.map(p => postCard(p)).join('')}</div>` : mine ? `<button class="link small" type="button" data-newpost="${esc(city)}">Add a photo from this day</button>` : ''}</li>`; });
  const loose = pl.posts.filter(p => !tied.has(p.id));
  return `<div class="page"><div class="wrap" style="max-width:860px">${back}
    <header class="place-h"><img src="${pl.visits.length ? exp(pl.visits[0].exp).img : pl.cover}" alt="" fetchpriority="high"><div><p class="hp-where">${FLAG[pl.cc] || ''} · ${mine ? 'Your' : first + '’s'} memories</p><h1 class="t-page">${esc(city)}</h1>
      <p class="small muted">${pl.visits.length ? `${plural(pl.visits.length, 'visit')} · ${pl.sports.join(', ')} · first ${longDate(pl.visits.at(-1).date)}` : 'Checked in, no session yet'}</p></div></header>
    <div class="acts-row">${mine ? `<button class="btn sm sun" type="button" data-newpost="${esc(city)}">Add a memory here</button>` : ''}<button class="btn sm line" type="button" data-shareplace="${u.id}~${encodeURIComponent(city)}">Share this place</button>${!mine && here ? `<a class="btn sm line" href="#exp-${here.id}">Play here too</a>` : ''}</div>
    ${visits.length ? `<ol class="visits">${visits.join('')}</ol>` : ''}
    ${loose.length ? `<h2 class="sec-t">${visits.length ? 'More from ' + esc(city) : 'Memories'}</h2><div class="feed">${loose.map(p => postCard(p)).join('')}</div>` : ''}
  </div></div>${footer()}`;
}
function postView(id) {
  const p = (db.posts || []).find(x => x.id === id);
  if (!p || !canSee(p)) return `<div class="page"><div class="wrap" style="max-width:720px"><div class="page-head"><div><h1 class="t-page" style="text-wrap:balance">This post isn’t here</h1><p class="muted">It was deleted, or its owner keeps it private.</p></div></div><a class="btn sun" href="#explore">See experiences</a></div></div>${footer()}`;
  const pu = db.users.find(x => x.id === p.by);
  return `<div class="page"><div class="wrap" style="max-width:720px"><a class="link small" href="${pu ? `#player-${pu.id}` : `#playpal-${p.by}`}">← ${esc((pu || host(p.by)).name.split(' ')[0])}’s page</a><div style="height:14px"></div>${postCard(p, true)}${(e => e ? `<section class="pv-play"><h2 class="sec-t">Play this with ${esc(host(e.hostId).name)}</h2><div class="grid3">${expCard(e)}</div></section>` : p.place ? `<a class="btn line" href="#explore">See experiences in ${esc(p.place)}</a>` : '')(exp(p.exp) || (host(p.by) && db.experiences.find(x => x.hostId === p.by)))}</div></div>${footer()}`;
}
// map.js sits outside this block and reads these helpers.
Object.assign(window, { $, $$, esc, exp, host, toast, keepApp, FLAG }); Object.defineProperty(window, 'app', { get: () => app, configurable: true });
if (!location.hash) history.replaceState(null, '', '#home');
render();
}
