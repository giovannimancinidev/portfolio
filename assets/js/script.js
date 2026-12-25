'use strict';
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Runs a DOM change as a View Transition where the browser has them.
  const morph = change => {
    if (!document.startViewTransition || calm.matches) { change(); return Promise.resolve(); }
    return document.startViewTransition(change).finished.catch(() => {});
  };

  /* ---------- home: the tiles ---------- */
  const home = $('.home'), row = $('.row'), tiles = $$('.tile'), art = $('.art');
  const me = $('#me'), info = $('#pick');
  let picked = 0;
  tiles.forEach((t, i) => t.style.setProperty('--i', i));
  const heroOf = t => `assets/games/${t.hash ? t.hash.slice(1) : 'home'}-hero.webp`;

  function pick(i) {
    i = Math.max(0, Math.min(tiles.length - 1, i));
    if (i === picked) return;
    picked = i;
    const t = tiles[i], d = t.dataset;
    tiles.forEach(x => x.classList.toggle('on', x === t));
    row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    root.style.setProperty('--amb', d.amb);
    $('meta[name=theme-color]').content = d.amb;

    me.hidden = i !== 0; info.hidden = i === 0;
    if (i) {
      $('small', info).textContent = d.meta;
      $('h2', info).textContent = t.getAttribute('aria-label');
      $('.line', info).textContent = d.line;
      $('.role', info).hidden = !d.role;
      $('.role span', info).textContent = d.role ?? '';
      $('.open').href = t.getAttribute('href');
      const out = $('.out');
      out.hidden = !d.link;
      if (d.link) { out.href = d.link; out.textContent = d.label; }
    }
    const lead = i ? info : me;
    lead.classList.remove('in'); void lead.offsetWidth; lead.classList.add('in');

    const img = new Image();
    img.src = heroOf(t); img.alt = ''; img.style.objectPosition = d.pos;
    const place = () => {
      if (picked !== i) return;            // already on another tile
      img.className = 'in';
      art.append(img);
      const old = $$('img', art).slice(0, -1);
      setTimeout(() => old.forEach(o => o.remove()), calm.matches ? 0 : 820);
    };
    img.decode().then(place, place);
  }

  // Mouse: pointing picks, clicking opens. Touch: the first tap picks, the second opens.
  let aim = 0;
  row.addEventListener('pointerover', e => {
    const t = e.target.closest('.tile');
    clearTimeout(aim);
    if (t && e.pointerType === 'mouse') aim = setTimeout(() => pick(tiles.indexOf(t)), 110);
  });
  row.addEventListener('pointerleave', () => clearTimeout(aim));
  row.addEventListener('click', e => {
    const i = tiles.indexOf(e.target.closest('.tile'));
    if (i < 0 || i === picked) return;
    e.preventDefault(); clearTimeout(aim); pick(i);
  });
  row.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) pick(tiles.indexOf(e.target)); });
  // Fetch the other artworks once the page is quiet, so that changing game is instant.
  addEventListener('load', () => setTimeout(() => tiles.forEach(t => { new Image().src = heroOf(t); }), 1200));

  /* ---------- all games: gliding ring and filter ---------- */
  const grid = $('.grid'), cards = $$('.card');
  const at = e => { const c = e.target.closest('.card'); if (c) cards.forEach(x => x.classList.toggle('at', x === c)); };
  grid.addEventListener('pointerover', at);
  grid.addEventListener('focusin', at);
  $('.filter').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('.filter button').forEach(x => x.setAttribute('aria-pressed', x === b));
    cards.forEach((c, i) => { c.style.viewTransitionName = `card-${i}`; });
    morph(() => {
      const f = b.dataset.f;
      cards.forEach(c => { c.hidden = !!f && !c.dataset.tags.split(' ').includes(f); c.classList.remove('last'); });
      grid.classList.toggle('some', !!f);
      const on = cards.filter(c => !c.hidden);
      if (f && on.length % 2) on.at(-1).classList.add('last');
    }).then(() => cards.forEach(c => { c.style.viewTransitionName = ''; }));
  });

  /* ---------- one game: #cinder-city opens <dialog id="cinder-city"> ---------- */
  const opened = () => $('dialog[open]');
  const wanted = () => { const el = document.getElementById(location.hash.slice(1)); return el?.matches('dialog') ? el : null; };
  const seen = el => { const r = el?.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? el : null; };
  const name = (els, on) => { ['shot', 'title'].forEach((n, i) => { if (els[i]) els[i].style.viewTransitionName = on ? n : ''; }); };
  const partsOf = d => [$('.cover img', d), $('.cover h2', d)];
  const sourceOf = id => {                 // where a game's picture and title are on the page now
    if (seen(home) && home.getBoundingClientRect().bottom > innerHeight / 2 && tiles[picked].hash === `#${id}`) return [$('img:last-of-type', art), $('h2', info)];
    const c = seen($(`.card[href="#${id}"]`));
    return c ? [$('img', c), $('h3', c)] : [];
  };

  async function route() {
    const was = opened(), now = wanted();
    if (was === now) return;
    if (now) {                             // lazy pictures in a closed dialog never load by themselves
      const img = partsOf(now)[0];
      img.loading = 'eager';
      await Promise.race([img.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 500))]);
      if (opened() !== was || wanted() !== now) return;
    }
    const a = was ? [] : sourceOf(now.id);
    let b = [];
    name(a, true);
    if (was && !now) name(partsOf(was), true);
    await morph(() => {
      name(a, false);
      if (was) name(partsOf(was), false);
      was?.close();
      if (now) { now.showModal(); now.scrollTop = 0; if (a.length) b = partsOf(now); }
      else b = sourceOf(was.id);
      name(b, true);
    });
    name(b, false);
  }
  function leave() {                       // drops the hash and leaves the page where it was
    if (!opened()) return;
    history.replaceState(null, '', location.pathname + location.search);
    route();
  }
  addEventListener('hashchange', route);
  $$('dialog').forEach(d => {
    d.addEventListener('cancel', e => { e.preventDefault(); leave(); });
    $('.close', d).addEventListener('click', leave);
  });
  const nearGame = d => {
    const ids = $$('dialog').map(x => x.id), i = ids.indexOf(opened().id);
    location.hash = ids[(i + d + ids.length) % ids.length];
  };

  /* ---------- keys ---------- */
  const atHome = () => scrollY < innerHeight * .5;
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d && opened()) { if (!e.repeat) nearGame(d); }
    else if (d && atHome()) { e.preventDefault(); pick(picked + d); if (document.activeElement.matches('.tile')) tiles[picked].focus({ preventScroll: true }); }
    else if (e.key === 'Enter' && picked && atHome() && !opened() && document.activeElement === document.body) location.hash = tiles[picked].hash;
  });

  /* ---------- a real controller ---------- */
  const held = {};
  let polling = false;
  function press(k) {
    const box = opened() ?? root, d = k === 'left' || k === 'up' ? -1 : 1;
    if (k === 'b') return opened() ? leave() : scrollTo({ top: 0 });
    if (k === 'up' || k === 'down') return box.scrollBy({ top: d * innerHeight * .6, behavior: calm.matches ? 'auto' : 'smooth' });
    if (k === 'a') { if (!opened() && atHome() && picked) location.hash = tiles[picked].hash; return; }
    if (opened()) nearGame(d); else if (atHome()) pick(picked + d);
  }
  function poll() {
    const p = [...navigator.getGamepads()].find(Boolean);
    if (!p) { polling = false; return; }
    const b = i => p.buttons[i]?.pressed, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, t = performance.now();
    const now = { a: b(0), b: b(1), up: b(12) || y < -.6, down: b(13) || y > .6, left: b(14) || x < -.6, right: b(15) || x > .6 };
    for (const k in now) {
      if (now[k] && !held[k]) { held[k] = t + 420; press(k); }
      else if (now[k] && k.length > 1 && t > held[k]) { held[k] = t + 200; press(k); }
      else if (!now[k]) held[k] = 0;
    }
    requestAnimationFrame(poll);
  }
  addEventListener('gamepadconnected', () => {
    if (polling) return;
    polling = true;
    $('.keys').innerHTML = '<kbd>D-pad</kbd> <span>Choose</span><kbd>A</kbd> <span>Open</span><kbd>B</kbd> <span>Back</span>';
    poll();
  });

  /* ---------- the bar: current section and time in Milan ---------- */
  const links = $$('nav a'), inView = new Map();
  const spy = new IntersectionObserver(es => {
    es.forEach(e => inView.set(e.target.id, e.isIntersecting));
    const on = links.find(a => inView.get(a.hash.slice(1)));
    links.forEach(a => a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }, { rootMargin: '-45% 0px -54% 0px' });
  links.forEach(a => spy.observe($(a.hash)));
  const clock = $('.clock time'), time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const tick = () => { clock.textContent = time.format(new Date()); };
  tick(); setInterval(tick, 5000);

  /* ---------- showreel: the YouTube player loads only on request ---------- */
  const poster = $('.poster');
  function play() {
    // Inside another site's frame YouTube may be blocked: there it stays a plain link.
    if (window.top !== window || !poster.isConnected) return false;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${poster.dataset.yt}?autoplay=1&rel=0`;
    f.title = 'Showreel';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    poster.replaceWith(f);
    return true;
  }
  poster.addEventListener('click', e => { if (play()) e.preventDefault(); });
  $('[data-play]').addEventListener('click', play);

  /* ---------- copy the email ---------- */
  const copy = $('#copy'), label = copy.textContent;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Select it above'; getSelection().selectAllChildren($('.mail')); }
    setTimeout(() => { copy.textContent = label; }, 2200);
  });

  if (wanted()) route();
}
