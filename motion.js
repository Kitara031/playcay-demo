// Playcay motion (GSAP 3.13, self-hosted in vendor/). Every route mounts its own context; leaving the route reverts it.
window.Motion = (() => {
  if (!window.gsap) return null;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  // A heavy route render must not stretch the wipe: skip lost time instead of slowing every tween down.
  gsap.ticker.lagSmoothing(0);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => innerWidth > 900;
  let ctx = null, lastKey = null, booted = false, busy = false, D = 0;
  const at = (el, pos = 'top 88%') => ({ trigger: el, start: `clamp(${pos})` });
  const dl = el => (D && el.getBoundingClientRect().top < innerHeight ? D : 0);

  // The sole steps through the doorway, the wordmark wipes in, then the lockup flies into the header.
  function intro(done) {
    const el = document.getElementById('intro');
    if (reduce || !el) { el?.remove(); return done(false); }
    const arch = el.querySelector('.arch'), sole = el.querySelector('.sole'), word = el.querySelector('.w'), lock = el.querySelector('.lockup');
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from(arch, { scale: .6, autoAlpha: 0, duration: .7, transformOrigin: '50% 100%' })
      .from(sole, { xPercent: -170, yPercent: 140, rotation: -70, autoAlpha: 0, duration: .75, ease: 'back.out(1.7)' }, .35)
      .to(arch, { scaleY: .94, scaleX: 1.04, duration: .12, yoyo: true, repeat: 1, ease: 'power1.inOut', transformOrigin: '50% 100%' }, '>-0.15')
      .fromTo(word, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .6, ease: 'power2.inOut' }, '-=0.1')
      .add(() => {
        const target = document.querySelector('.bar .logo');
        if (!target) return;
        const a = lock.getBoundingClientRect(), b = target.getBoundingClientRect();
        gsap.to(lock, { x: b.left - a.left + (b.width - a.width) / 2, y: b.top - a.top + (b.height - a.height) / 2, scale: b.height / a.height, duration: .8, ease: 'power3.inOut' });
      }, '+=0.25')
      .to(el, { backgroundColor: 'rgba(14,14,12,0)', duration: .6, ease: 'none' }, '<0.15')
      .add(() => done(true), '<0.05')
      .to(el, { autoAlpha: 0, duration: .25 }, '>0.35')
      .add(() => el.remove());
    el.addEventListener('pointerdown', () => tl.timeScale(4), { once: true });
  }

  function openDoor(fast) {
    const win = document.querySelector('.door-win');
    if (!win) return;
    const w = innerWidth, h = innerHeight, aw = Math.max(220, Math.min(w * .3, 440)), side = (w - aw) / 2, top = h * .14, bottom = h * .1, R = aw / 2;
    const tl = gsap.timeline();
    tl.fromTo(win, { clipPath: `inset(${top}px ${side}px ${bottom}px ${side}px round ${R}px ${R}px 0px 0px)` },
      { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)', duration: fast ? .9 : 1.4, ease: 'expo.inOut' })
      .fromTo(win.querySelectorAll('img'), { scale: 1.35 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0);
    // The four sports rise one after another, then the rest.
    tl.from('.door .sl-s, .door .sl-w', { yPercent: 60, autoAlpha: 0, duration: .9, stagger: .08, ease: 'expo.out' }, fast ? .3 : .65)
      .from('.door .lead, .door .cta > *, .door .door-cap', { y: 20, autoAlpha: 0, duration: .7, stagger: .06, ease: 'power3.out' }, '<0.45');
    // Scroll away: the photo drifts, the words lift and fade.
    gsap.to('.door-win img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.door', start: 'top top', end: 'bottom top', scrub: true } });
  }

  function scrollPieces(entrance) {
    // Four sports slide sideways while the section is pinned (wide screens).
    const track = document.querySelector('.hsports .track');
    if (track && wide()) {
      const dist = () => track.scrollWidth - innerWidth;
      const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.hsports', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
      track.querySelectorAll('.panel-s img').forEach(img => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentNode, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
      track.querySelectorAll('.panel-s h3').forEach(t => gsap.from(t, { yPercent: 60, autoAlpha: 0, ease: 'power3.out', scrollTrigger: { trigger: t.parentNode, containerAnimation: tween, start: 'left 75%', toggleActions: 'play none none reverse' } }));
    } else if (track) {
      track.querySelectorAll('.panel-s').forEach(p => gsap.from(p, { y: 60, autoAlpha: 0, duration: .9, ease: 'power3.out', delay: dl(p), scrollTrigger: at(p, 'top 90%') }));
    }
    // Place names run on a loop; scrolling up reverses them.
    const mq = document.querySelector('.marquee .track');
    if (mq) {
      mq.innerHTML += mq.innerHTML;
      const loop = gsap.to(mq, { xPercent: -50, duration: 38, ease: 'none', repeat: -1 });
      ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onUpdate: s => gsap.to(loop, { timeScale: s.direction * Math.min(4, 1 + Math.abs(s.getVelocity()) / 600), duration: .4, overwrite: true }) });
    }
    if (!entrance) return;
    // Headlines rise line by line.
    document.querySelectorAll('[data-split]').forEach(h => {
      const s = SplitText.create(h, { type: 'lines', mask: 'lines' });
      gsap.from(s.lines, { yPercent: 110, duration: 1, stagger: .1, ease: 'expo.out', delay: dl(h), scrollTrigger: at(h) });
    });
    document.querySelectorAll('.count-up').forEach(el => {
      const n = +el.dataset.n, o = { v: 0 };
      gsap.to(o, { v: n, duration: 1.6, ease: 'power2.out', delay: dl(el), scrollTrigger: at(el, 'top 90%'), onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString(); } });
    });
    // The host badge lands like a passport stamp.
    document.querySelectorAll('[data-stamp]').forEach(el => {
      el.classList.remove('rv');
      gsap.from(el, { scale: 1.5, rotation: -10, autoAlpha: 0, duration: .7, ease: 'back.out(2.2)', delay: dl(el), scrollTrigger: at(el, 'top 80%') });
    });
    // Footprints appear one step at a time, like someone just walked past.
    document.querySelectorAll('.prints').forEach(p => gsap.from(p.children, { autoAlpha: 0, scale: .4, y: 12, duration: .35, stagger: .14, ease: 'back.out(2.4)', delay: dl(p), scrollTrigger: at(p, 'top 90%') }));
    document.querySelectorAll('[data-bounce]').forEach(el => gsap.from(el, { yPercent: -80, rotation: -25, autoAlpha: 0, duration: 1, ease: 'bounce.out', delay: dl(el), scrollTrigger: at(el, 'top 85%') }));
    // Cards come up in small waves instead of all at once.
    document.querySelectorAll('.rail, .grid3, .steps, .countries').forEach(g => {
      const items = [...g.children].filter(c => c.classList.contains('rv'));
      items.forEach(c => c.classList.remove('rv'));
      if (items.length) gsap.from(items, { y: 70, autoAlpha: 0, rotation: 1.5, duration: .9, stagger: .08, ease: 'power3.out', delay: dl(g), scrollTrigger: at(g, 'top 85%') });
    });
    // Page-level entrances for non-home views.
    const eh = document.querySelector('.exp-hero');
    if (eh) {
      gsap.from(eh.querySelector('img'), { scale: 1.2, duration: 1.6, ease: 'expo.out', delay: D });
      const s = SplitText.create(eh.querySelector('h1'), { type: 'lines', mask: 'lines' });
      gsap.from(s.lines, { yPercent: 110, duration: 1, stagger: .08, ease: 'expo.out', delay: D + .15 });
      gsap.to(eh.querySelector('img'), { yPercent: 15, ease: 'none', scrollTrigger: { trigger: eh, start: 'top top', end: 'bottom top', scrub: true } });
    }
    const ph = document.querySelector('.page h1');
    if (ph && !eh) { const s = SplitText.create(ph, { type: 'lines', mask: 'lines' }); gsap.from(s.lines, { yPercent: 110, duration: .9, stagger: .08, ease: 'expo.out', delay: D }); }
    const form = document.querySelector('.wiz .form');
    if (form) {
      gsap.from(form.children, { x: 40, autoAlpha: 0, duration: .6, stagger: .05, ease: 'power3.out', delay: D });
      gsap.from('.wiz .art img', { scale: 1.15, duration: 1.4, ease: 'expo.out' });
      gsap.from('.wiz .art blockquote', { y: 30, autoAlpha: 0, duration: .8, delay: .2, ease: 'power3.out' });
    }
    document.querySelectorAll('.page .panel, .page .kpi').forEach((p, i) => gsap.from(p, { y: 30, autoAlpha: 0, duration: .7, delay: D + .05 * Math.min(i, 8), ease: 'power3.out' }));
  }

  let rt = 0; const refreshSoon = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 150); };
  // Buttons lean towards the pointer a little.
  function magnets() {
    if (!matchMedia('(hover: hover)').matches) return;
    document.querySelectorAll('.btn').forEach(b => {
      const xTo = gsap.quickTo(b, 'x', { duration: .4, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: .4, ease: 'power3' });
      b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .25); yTo((e.clientY - r.top - r.height / 2) * .35); });
      b.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
  }

  function mount(route, key) {
    const entrance = key !== lastKey; lastKey = key; lastRoute = route;
    if (reduce) return;
    ctx = gsap.context(() => {
      if (!booted && route !== 'home') { booted = true; document.getElementById('intro')?.remove(); }
      if (route === 'home' && entrance) {
        if (!booted) { booted = true; intro(played => openDoor(!played)); } else openDoor(true);
      }
      scrollPieces(entrance);
      magnets();
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    document.querySelectorAll('#view img').forEach(im => im.complete || im.addEventListener('load', refreshSoon, { once: true }));
  }
  // The pinned sideways scroll exists only on wide screens: crossing 900px rebuilds the page's motion without replaying entrances.
  let lastRoute = null;
  matchMedia('(min-width: 901px)').addEventListener('change', () => { if (!ctx || reduce) return; unmount(); mount(lastRoute, lastKey); });
  // Leaving home mid-intro must not leave the curtain up: revert would rewind it to fully visible.
  function unmount() { ctx?.revert(); ctx = null; if (booted) document.getElementById('intro')?.remove(); }

  // A sun-yellow panel with the arch sweeps over the page between routes.
  function wipe(render) {
    const w = document.getElementById('wipe');
    if (reduce || !w || busy || !booted) { booted = true; document.getElementById('intro')?.remove(); return render(); }
    busy = true;
    gsap.timeline({ onComplete: () => { busy = false; } })
      .fromTo(w, { yPercent: 100, y: 0, autoAlpha: 1 }, { yPercent: 0, duration: .32, ease: 'power3.in' })
      .fromTo(w.querySelector('.wm'), { scale: .6, rotation: -20 }, { scale: 1, rotation: 0, duration: .4, ease: 'back.out(2)' }, '<0.15')
      .fromTo(w.querySelector('.ww'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .35, ease: 'power2.out' }, '<0.1')
      .add(() => { D = .3; render(); D = 0; })
      .to(w, { yPercent: -100, duration: .45, ease: 'power3.inOut' })
      .set(w, { autoAlpha: 0 });
  }
  // Trail menu: a doorway rises from the ground, the route draws, the sole walks to the stop you point at.
  let menuTl = null;
  const DOOR_SHUT = 'inset(100% 44% 0% 44% round 50vw 50vw 0px 0px)', DOOR_OPEN = 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)';
  function soleTo(tr, i, quick) {
    const sole = tr.querySelector('.tr-sole'), li = tr.querySelectorAll('.tr-route li')[i];
    if (!sole || !li) return;
    const y = li.offsetTop + li.querySelector('b').offsetHeight / 2 - sole.offsetHeight / 2;
    gsap.killTweensOf(sole);
    if (quick) return gsap.set(sole, { y, rotation: 120 });
    const hops = Math.max(2, Math.round(Math.abs(y - gsap.getProperty(sole, 'y')) / 40));
    gsap.to(sole, { y, duration: .16 * hops, ease: 'power1.inOut' });
    gsap.fromTo(sole, { rotation: 108 }, { rotation: 132, duration: .08, repeat: hops * 2 - 1, yoyo: true, ease: 'sine.inOut', onComplete: () => gsap.to(sole, { rotation: 120, duration: .15 }) });
    const imgs = tr.querySelectorAll('.tr-photo img'), cap = tr.querySelector('.tr-photo figcaption');
    imgs.forEach((im, k) => { if (k === i && !im.classList.contains('on')) { imgs.forEach(x => x.classList.remove('on')); im.classList.add('on'); gsap.fromTo(im, { scale: 1.15, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .7, ease: 'expo.out' }); } });
    if (cap) cap.textContent = li.querySelector('small').textContent;
  }
  function menu(tr, open) {
    menuTl?.kill();
    if (reduce) { tr.hidden = !open; tr.classList.toggle('on', open); tr.style.clipPath = 'none'; return; }
    if (open) {
      tr.hidden = false; tr.classList.add('on');
      const here = +tr.dataset.here || 0, stops = tr.querySelectorAll('.tr-route li');
      soleTo(tr, 0, true);
      menuTl = gsap.timeline()
        .fromTo(tr, { clipPath: DOOR_SHUT }, { clipPath: DOOR_OPEN, duration: .85, ease: 'expo.inOut' })
        .fromTo(tr.querySelector('.tr-photo'), { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 28px 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 28px 28px)', duration: .9, ease: 'expo.out' }, .35)
        .fromTo(tr.querySelector('.tr-route svg.line'), { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: .8, ease: 'power2.out' }, .4)
        .from(stops, { x: -40, autoAlpha: 0, duration: .6, stagger: .06, ease: 'power3.out' }, .45)
        .from(tr.querySelector('.tr-foot'), { y: 20, autoAlpha: 0, duration: .5 }, .8)
        .fromTo(tr.querySelector('.tr-sole'), { autoAlpha: 0, scale: .4 }, { autoAlpha: 1, scale: 1, duration: .4, ease: 'back.out(2)' }, .7)
        .add(() => soleTo(tr, here), .9);
      if (!tr.dataset.wired) {
        tr.dataset.wired = 1;
        tr.addEventListener('pointerover', e => { const a = e.target.closest('[data-stop]'); if (a) soleTo(tr, +a.dataset.stop); });
        tr.addEventListener('focusin', e => { const a = e.target.closest('[data-stop]'); if (a) soleTo(tr, +a.dataset.stop); });
      }
    } else {
      menuTl = gsap.timeline({ onComplete: () => { tr.classList.remove('on'); tr.hidden = true; } })
        .to(tr.querySelectorAll('.tr-route li, .tr-foot'), { autoAlpha: 0, x: 20, duration: .25, stagger: .02 })
        .to(tr, { clipPath: DOOR_SHUT, duration: .55, ease: 'expo.in' }, .1)
        .set(tr.querySelectorAll('.tr-route li, .tr-foot'), { clearProps: 'all' });
    }
  }
  return { mount, unmount, wipe, menu };
})();
