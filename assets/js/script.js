'use strict';
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CLEAR = ['#dfe6ea', '#15181b'];    // the shell outside the games: clear plastic

  const views = $$('.view'), tabs = $$('nav a[href^="#"]');
  const carts = $$('.cart'), row = $('.carts'), stage = $('.stage');
  const isGame = v => v.classList.contains('game');
  let view = $('#games'), picked = 0;

  const paint = ([shell, trim]) => {
    root.style.setProperty('--shell', shell);
    root.style.setProperty('--trim', trim);
    $('meta[name=theme-color]').content = shell;
  };
  const colours = el => [el.style.getPropertyValue('--bg'), el.style.getPropertyValue('--ink')];

  /* ---------- hints: what the buttons do right now ---------- */
  const PAD = arms => `<svg viewBox="0 0 22 22"><path fill="#7d838b" d="M8 1h6v7h7v6h-7v7H8v-7H1V8h7z"/><path fill="#fff" d="${arms}"/></svg>`;
  const ACROSS = PAD('M1 8h6v6H1zM15 8h6v6h-6z'), DOWN = PAD('M8 1h6v6H8zM8 15h6v6H8z');
  function hints() {
    const h = [];
    if (view.id === 'games') h.push(['pad', ACROSS, 'Choose a game'], ['', '<b>A</b>', 'Open']);
    else if (isGame(view)) h.push(['pad opt', DOWN, 'Scroll'], ['opt', ACROSS, 'Other games'], ['', '<b>B</b>', 'Back'], ['', '<b>A</b>', $('.facts .btn', view) ? 'Visit its page' : 'Next game']);
    else if (view.id === 'showreel') h.push(['', '<b>B</b>', 'Back'], ['', '<b>A</b>', 'Play']);
    else if (view.id === 'about') h.push(['pad', DOWN, 'Scroll'], ['', '<b>B</b>', 'Back'], ['', '<b>A</b>', 'Open the CV']);
    else h.push(['', '<b>B</b>', 'Back'], ['', '<b>A</b>', 'Copy the address']);
    $('.hints').innerHTML = h.map(([c, icon, text]) => `<span class="${c}">${icon}${text}</span>`).join('');
  }

  /* ---------- home: choosing a cartridge ---------- */
  function pick(i, dir = Math.sign(i - picked)) {
    i = (i + carts.length) % carts.length;
    const c = carts[i];
    carts.forEach(x => x.classList.toggle('on', x === c));
    if (view.id === 'games') paint(colours(c));
    const left = c.offsetLeft - row.offsetLeft;
    row.scrollTo({ left: left - (row.clientWidth - c.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    if (i === picked) return;
    picked = i;
    $('.info h2').textContent = c.dataset.name;
    $('.info p span').textContent = c.dataset.line;
    $('.info small').textContent = c.dataset.meta;
    $('.open').href = stage.href = c.getAttribute('href');

    const img = new Image();
    img.src = c.dataset.src; img.alt = ''; img.style.objectPosition = c.dataset.pos;
    const place = () => {
      if (picked !== i) return;            // already on another cartridge
      img.className = dir < 0 ? 'prev-in' : 'next-in';
      stage.append(img);
      const old = $$('img', stage).slice(0, -1);
      setTimeout(() => old.forEach(o => o.remove()), calm.matches ? 0 : 400);
    };
    img.decode().then(place, place);
  }
  row.addEventListener('click', e => {     // first press picks, second press opens
    const c = e.target.closest('.cart');
    if (!c || c === carts[picked]) return;
    e.preventDefault(); blip('move'); pick(carts.indexOf(c));
  });
  row.addEventListener('focusin', e => {   // reached with the Tab key
    const c = e.target.closest('.cart');
    if (c?.matches(':focus-visible')) pick(carts.indexOf(c));
  });

  /* ---------- views: the hash names the one on screen ---------- */
  const wanted = () => views.find(v => v.id === location.hash.slice(1)) ?? $('#games');
  const seen = el => { const r = el?.getBoundingClientRect(), s = view.getBoundingClientRect(); return r && r.width && r.bottom > s.top && r.top < s.bottom ? el : null; };
  const picture = v => isGame(v) ? $('.shot img', v) : v.id === 'games' ? $('img:last-of-type', stage) : null;

  async function route() {
    const was = view, now = wanted();
    if (was === now) return;
    const a = seen(picture(was)), b = picture(now);
    if (isGame(now)) {                     // lazy pictures in a hidden view never load by themselves
      b.loading = 'eager';
      await Promise.race([b.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 500))]);
      if (view !== was || wanted() !== now) return;
    }
    const swap = () => {
      if (a) a.style.viewTransitionName = '';
      was.hidden = true; now.hidden = false; now.scrollTop = 0;
      view = now;
      if (was.id === 'showreel') stop();
      carts.forEach(c => c.classList.remove('load'));
      const tab = isGame(now) ? 'games' : now.id;
      tabs.forEach(t => t.hash === `#${tab}` ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
      if (isGame(now)) pick(carts.findIndex(c => c.hash === `#${now.id}`));
      paint(isGame(now) ? colours(now) : now.id === 'games' ? colours(carts[picked]) : CLEAR);
      hints();
      if (a && b) b.style.viewTransitionName = 'shot';
      $('h2[tabindex]', now)?.focus({ preventScroll: true });
    };
    if (a && b && document.startViewTransition && !calm.matches) {
      a.style.viewTransitionName = 'shot';
      await document.startViewTransition(swap).finished.catch(() => {});
    } else swap();
    if (b) b.style.viewTransitionName = '';
  }
  addEventListener('hashchange', route);
  const go = id => { location.hash = id; };

  /* ---------- the buttons ---------- */
  const scroll = d => view.scrollBy({ top: d * view.clientHeight * .45, behavior: calm.matches ? 'auto' : 'smooth' });
  const turnTab = d => {
    const i = tabs.findIndex(t => t.hasAttribute('aria-current'));
    go(tabs[(i + d + tabs.length) % tabs.length].hash.slice(1));
  };
  const nearGame = d => {
    const i = carts.findIndex(c => c.hash === `#${view.id}`);
    go(carts[(i + d + carts.length) % carts.length].hash.slice(1));
  };
  // A controller press is no "user gesture" to the browser, so a new tab would be blocked: use this one.
  const follow = link => navigator.userActivation?.isActive === false ? location.assign(link.href) : link.click();
  function press(k) {
    navigator.vibrate?.(8);
    const home = view.id === 'games', d = { left: -1, up: -1, l: -1 }[k] ?? 1;
    blip(k === 'a' ? 'ok' : k === 'b' ? 'back' : 'move');
    if (k === 'l' || k === 'r') return turnTab(d);
    if (k === 'b') return home ? undefined : go('games');
    if (k === 'a') {
      if (home) { carts[picked].classList.add('load'); return setTimeout(() => go(carts[picked].hash.slice(1)), calm.matches ? 0 : 150); }
      if (isGame(view)) { const link = $('.facts .btn', view); return link ? follow(link) : nearGame(1); }
      if (view.id === 'showreel') return $('.poster')?.click();
      if (view.id === 'about') return follow($('nav .cv'));
      return $('#copy').click();
    }
    if (home) return pick(picked + d, d);
    if (k === 'up' || k === 'down') return scroll(d);
    return isGame(view) ? nearGame(d) : turnTab(d);
  }

  const light = (k, on) => $(`[data-k=${k}]`).classList.toggle('on', on);
  let wait = 0;
  const release = () => { clearTimeout(wait); $$('[data-k].on').forEach(b => b.classList.remove('on')); };
  $$('[data-k]').forEach(b => {
    const k = b.dataset.k, repeats = /up|down|left|right/.test(k);
    b.addEventListener('pointerdown', e => {
      if (e.button) return;
      release(); light(k, true);
      if (k === 'a') return;               // A may open a link: on touch that is allowed on release only
      press(k);
      const again = () => { press(k); wait = setTimeout(again, 260); };
      if (repeats) wait = setTimeout(again, 480);
    });
    b.addEventListener('click', e => { if (!e.detail || k === 'a') press(k); });   // no detail: Enter, Space, screen readers
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, release);

  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', a: 'a', Enter: 'a', b: 'b', Escape: 'b', l: 'l', r: 'r' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k || (e.key === 'Enter' && e.target.closest('a, button'))) return;
    if (e.repeat && !/Arrow/.test(e.key)) return;
    e.preventDefault(); light(k, true); press(k);
  });
  addEventListener('keyup', release);

  /* ---------- a real controller ---------- */
  const held = {};
  let polling = false;
  function poll() {
    const p = [...navigator.getGamepads()].find(Boolean);
    if (!p) { polling = false; release(); return; }
    const b = i => p.buttons[i]?.pressed, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, t = performance.now();
    const now = { a: b(0), b: b(1), l: b(4), r: b(5), up: b(12) || y < -.6, down: b(13) || y > .6, left: b(14) || x < -.6, right: b(15) || x > .6 };
    for (const k in now) {
      if (now[k] && !held[k]) { held[k] = t + 420; light(k, true); press(k); }
      else if (now[k] && t > held[k] && k.length > 2) { held[k] = t + 220; press(k); }
      else if (!now[k] && held[k]) { held[k] = 0; light(k, false); }
    }
    requestAnimationFrame(poll);
  }
  addEventListener('gamepadconnected', () => {
    if (polling) return;
    polling = true;
    $('.hints').innerHTML = '<span class="pad">Controller connected</span>';
    setTimeout(hints, 1800);
    poll();
  });

  /* ---------- sound: off until the switch on the shell is moved ---------- */
  const sound = $('#sound');
  let audio = null;
  const on = () => sound.getAttribute('aria-checked') === 'true';
  function blip(kind) {
    if (!on()) return;
    try {
      audio ??= new AudioContext(); audio.resume();
      const notes = { move: [520], ok: [660, 990], back: [440, 294] }[kind];
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .065;
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(.045, t); g.gain.exponentialRampToValueAtTime(.0001, t + .075);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .08);
      });
    } catch { /* no audio here */ }
  }
  const setSound = v => sound.setAttribute('aria-checked', v);
  try { setSound(localStorage.getItem('sound') === 'on'); } catch { /* storage may be blocked */ }
  sound.addEventListener('click', () => {
    setSound(!on()); blip('ok');
    try { localStorage.setItem('sound', on() ? 'on' : 'off'); } catch { /* same */ }
  });

  /* ---------- showreel: the YouTube player loads only on request ---------- */
  const poster = $('.poster');
  poster.addEventListener('click', e => {
    // Inside another site's frame YouTube may be blocked: there it stays a plain link.
    if (window.top !== window) return;
    e.preventDefault();
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${poster.dataset.yt}?autoplay=1&rel=0`;
    f.title = 'Showreel';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    poster.replaceWith(f);
  });
  function stop() { $('.reel iframe')?.replaceWith(poster); }

  /* ---------- copy the email ---------- */
  const copy = $('#copy'), label = copy.textContent;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Select it above'; getSelection().selectAllChildren($('.mail')); }
    setTimeout(() => { copy.textContent = label; }, 2200);
  });

  /* ---------- power on ---------- */
  carts[0].classList.add('on');
  hints();
  if (wanted() !== view) { root.classList.add('deep'); route(); }
}
