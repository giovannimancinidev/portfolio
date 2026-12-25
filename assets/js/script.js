'use strict';
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Runs a DOM change as a View Transition where the browser has them.
  const morph = change => {
    if (!document.startViewTransition || calm.matches) { change(); return Promise.resolve(); }
    return document.startViewTransition(change).finished.catch(() => {});
  };

  /* ---------- the gear in the hero ---------- */
  const tiles = $$('.tile');
  const games = tiles.map(t => ({
    href: t.getAttribute('href'),
    name: $('h3', t).textContent,
    line: $('p', t).textContent,
    src: $('img', t).getAttribute('src'),
    alt: $('img', t).alt,
    pos: t.dataset.dial,
  }));
  const step = 360 / games.length;
  const gear = $('.gear'), wheel = $('svg', gear), win = $('.window'), labels = $$('text', gear);
  let turn = 0, current = 0;               // turn counts notches and is never wrapped
  const mod = n => ((n % games.length) + games.length) % games.length;

  const setTurn = t => { turn = t; gear.style.setProperty('--turn', `${-t * step}deg`); };

  function show(t) {
    setTurn(t);
    const i = mod(t), g = games[i];
    labels.forEach((l, k) => l.classList.toggle('on', k === i));
    if (i === current) return;
    current = i;
    $('.now strong').textContent = g.name;
    $('.now p').textContent = g.line;
    $('.open').href = win.href = g.href;
    win.setAttribute('aria-label', `Open ${g.name}`);

    const img = new Image();
    img.alt = g.alt; img.src = g.src; img.style.objectPosition = g.pos;
    const place = () => {
      if (current !== i) return;           // the gear has moved on
      img.className = 'in';
      win.append(img);
      const old = $$('img', win).slice(0, -1);
      setTimeout(() => old.forEach(o => o.remove()), calm.matches ? 0 : 620);
    };
    img.decode().then(place, place);
  }
  show(0);

  $('#prev').addEventListener('click', () => show(turn - 1));
  $('#next').addEventListener('click', () => show(turn + 1));
  $('.hero').addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(turn - 1);
    if (e.key === 'ArrowRight') show(turn + 1);
  });

  // Drag to turn. A press that does not move picks the name under it.
  let grab = null;
  const angle = e => {
    const r = gear.getBoundingClientRect(), size = win.offsetWidth;
    return Math.atan2(e.clientY - r.top - size / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
  };
  wheel.addEventListener('pointerdown', e => {
    if (e.button) return;
    grab = { last: angle(e), from: turn, moved: 0, label: e.target.closest('text') };
    wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener('pointermove', e => {
    if (!grab) return;
    const a = angle(e), d = ((a - grab.last + 540) % 360) - 180;
    grab.last = a; grab.moved += Math.abs(d);
    if (grab.moved > 2) { gear.classList.add('drag'); setTurn(turn - d / step); }
  });
  const drop = () => {
    if (!grab) return;
    const { moved, label, from } = grab;
    grab = null; gear.classList.remove('drag');
    if (moved > 2) return show(Math.round(turn));
    if (!label) return show(from);
    let d = mod(+label.dataset.i - mod(from));
    if (d > games.length / 2) d -= games.length;
    show(from + d);
  };
  wheel.addEventListener('pointerup', drop);
  wheel.addEventListener('pointercancel', drop);

  /* ---------- filter ---------- */
  const grid = $('.tiles');
  $('.filter').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('.filter button').forEach(x => x.setAttribute('aria-pressed', x === b));
    morph(() => {
      const f = b.dataset.f;
      tiles.forEach(t => { t.hidden = !!f && !t.dataset.tags.split(' ').includes(f); t.classList.remove('last'); });
      grid.classList.toggle('some', !!f);
      const on = tiles.filter(t => !t.hidden);
      if (f && on.length % 2) on.at(-1).classList.add('last');
    });
  });

  /* ---------- one game: #cinder-city opens <dialog id="cinder-city"> ---------- */
  const opened = () => $('dialog[open]');
  const wanted = () => {
    const el = document.getElementById(location.hash.slice(1));
    return el?.matches('dialog') ? el : null;
  };
  let from = null;                         // the picture the page grows out of

  async function route() {
    const was = opened(), now = wanted();
    if (was === now) return;
    const tileOf = d => d && $(`.tile[href="#${d.id}"] img`);
    const visible = el => { const r = el?.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? el : null; };
    const a = was ? $('.shot img', was) : visible(from);
    from = null;
    const b = now ? $('.shot img', now) : null;
    if (now) {                             // lazy pictures in a closed dialog never load by themselves
      b.loading = 'eager';
      await Promise.race([b.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 500))]);
    }
    if (opened() !== was || wanted() !== now) return;
    if (a && (now || visible(tileOf(was)))) a.style.viewTransitionName = 'shot';
    let end = b;
    await morph(() => {
      if (a) a.style.viewTransitionName = '';
      was?.close();
      if (now) { now.showModal(); now.scrollTop = 0; }
      else end = visible(tileOf(was));
      if (a && end) end.style.viewTransitionName = 'shot';
    });
    if (end) end.style.viewTransitionName = '';
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !document.getElementById(a.hash.slice(1))?.matches('dialog')) return;
    from = a.classList.contains('tile') ? $('img', a) : a === win || a.classList.contains('open') ? $('img:last-of-type', win) : null;
  });
  addEventListener('hashchange', route);
  if (wanted()) route();

  function leave() {
    // Leaves the scroll position alone: the hash goes, the page stays where it was.
    if (!opened()) return;
    history.replaceState(null, '', location.pathname + location.search);
    route();
  }
  $$('dialog').forEach(d => {
    d.addEventListener('cancel', e => { e.preventDefault(); leave(); });
    $('.close', d).addEventListener('click', leave);
  });

  /* ---------- showreel: the YouTube player loads only on request ---------- */
  const poster = $('.poster');
  function play() {
    // Inside another site's frame YouTube may be blocked: keep the plain link there.
    if (window.top !== window || !poster.isConnected) return false;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${poster.dataset.yt}?autoplay=1&rel=0`;
    f.title = 'Showreel';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    poster.replaceWith(f);
    f.focus({ preventScroll: true });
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
}
