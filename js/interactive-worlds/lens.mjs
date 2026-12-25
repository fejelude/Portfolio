// The six miniature worlds are like little display cases. A mouse moves the
// viewpoint and its colored reflection, without moving the card hit target or
// changing any of the original SVG animation timelines.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const STILL = Object.freeze({ x: 0, y: 0, depth: 0 });
const SETTLE_MS = 52;
const EPSILON = .004;

// Different worlds have subtly different optical depths. The more planar OS
// display remains flatter than the room and city windows.
const LENS_PROFILES = Object.freeze({
  room: { panX: 1.9, panY: 1.45, bank: 1.55, zoom: .058, glow: .34 },
  universe: { panX: 1.55, panY: 1.7, bank: 1.35, zoom: .056, glow: .43 },
  lab: { panX: 1.5, panY: 1.35, bank: 1.5, zoom: .054, glow: .35 },
  os: { panX: 1.2, panY: 1.1, bank: .9, zoom: .048, glow: .29 },
  tokyo: { panX: 1.9, panY: 1.4, bank: 1.55, zoom: .058, glow: .32 },
  particles: { panX: 1.55, panY: 1.7, bank: 1.4, zoom: .056, glow: .43 }
});

export function lensSample(clientX, clientY, rect) {
  if (!rect || ![clientX, clientY, rect.left, rect.top, rect.width, rect.height].every(Number.isFinite)
      || rect.width <= 0 || rect.height <= 0) return { ...STILL };
  return {
    x: clamp((clientX - rect.left) * 2 / rect.width - 1, -1, 1),
    y: clamp((clientY - rect.top) * 2 / rect.height - 1, -1, 1),
    depth: 1
  };
}

// Time-based exponential damping, rather than a per-frame constant, keeps
// the same response speed at 30, 60, or 120 Hz. Large tab delays are bounded.
export function dampLens(current, target, deltaMs) {
  const elapsed = Number.isFinite(deltaMs) ? clamp(deltaMs, 0, 64) : 0;
  const a = 1 - Math.exp(-elapsed / SETTLE_MS);
  const next = {};
  for (const key of ['x', 'y', 'depth']) {
    const value = current[key] + (target[key] - current[key]) * a;
    next[key] = Math.abs(value - target[key]) <= EPSILON ? target[key] : value;
  }
  return next;
}

export function lensPose(state, world) {
  const profile = LENS_PROFILES[world] || LENS_PROFILES.os;
  const depth = clamp(state.depth, 0, 1);
  const x = clamp(state.x, -1, 1) * depth;
  const y = clamp(state.y, -1, 1) * depth;
  return {
    panX: -x * profile.panX,
    panY: -y * profile.panY,
    rotateX: y * profile.bank,
    rotateY: -x * profile.bank,
    scale: 1 + depth * profile.zoom,
    glassX: x * 70,
    glassY: y * 36,
    opacity: depth * profile.glow
  };
}

export function mountInteractiveLens(doc = document, win = doc.defaultView) {
  const body = doc.body;
  const grid = doc.querySelector('.iw-hub .iw-grid');
  if (!body?.classList.contains('iw-hub') || !grid || grid.hasAttribute('data-iw-lens-ready')) return () => {};

  const life = new win.AbortController();
  const signal = life.signal;
  const pointer = win.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = win.matchMedia('(forced-colors: active)');
  const connection = win.navigator.connection;
  let frame = null, lastTime = null, suspended = false;
  const active = new Set();
  const states = [];

  function eligible() {
    return !signal.aborted && !suspended && !doc.hidden && pointer.matches
      && !reduced.matches && !contrast.matches && !connection?.saveData
      && !body.hasAttribute('data-motion-paused');
  }

  function cleanupState(state) {
    state.current = { ...STILL };
    state.target = { ...STILL };
    state.rect = null;
    state.stage.removeAttribute('data-iw-lens-active');
    if (state.initialTransform) state.art.style.transform = state.initialTransform;
    else state.art.style.removeProperty('transform');
    state.glass.style.removeProperty('transform');
    state.glass.style.removeProperty('opacity');
    active.delete(state);
  }

  function stop() {
    if (frame !== null) win.cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
    for (const state of active) cleanupState(state);
  }

  function schedule() {
    if (frame === null && eligible() && active.size) frame = win.requestAnimationFrame(paint);
  }

  function paint(now) {
    frame = null;
    if (!eligible()) { stop(); return; }
    const dt = lastTime === null ? 1000 / 60 : now - lastTime;
    lastTime = now;
    let unsettled = false;
    for (const state of active) {
      state.current = dampLens(state.current, state.target, dt);
      const { x, y, depth } = state.current;
      if (!depth && !state.target.depth) { cleanupState(state); continue; }
      const pose = lensPose(state.current, state.world);
      // Only composite-stage properties, on the two actual moving layers.
      // No geometry, filters, background paints, or pointer capture per frame.
      const f = value => value.toFixed(3);
      state.art.style.transform = 'translate3d(' + f(pose.panX) + '%,' + f(pose.panY) +
        '%,0) perspective(700px) rotateX(' + f(pose.rotateX) + 'deg) rotateY(' +
        f(pose.rotateY) + 'deg) scale(' + f(pose.scale) + ')';
      state.glass.style.transform = 'translate3d(' + f(-50 + pose.glassX) + '%,' +
        f(-50 + pose.glassY) + '%,0)';
      state.glass.style.opacity = f(pose.opacity);
      if (x !== state.target.x || y !== state.target.y || depth !== state.target.depth) unsettled = true;
    }
    if (unsettled) schedule();
    else lastTime = null;
  }

  function point(state, event) {
    // A touch gesture remains the original native scroll/tap. Pen and mixed
    // input devices can still use all links without decoration.
    if (event.pointerType !== 'mouse' || !eligible()) return;
    if (!state.rect) state.rect = state.stage.getBoundingClientRect();
    state.target = lensSample(event.clientX, event.clientY, state.rect);
    if (!state.target.depth) return;
    state.stage.setAttribute('data-iw-lens-active', '');
    active.add(state);
    schedule();
  }

  function release(state) {
    state.rect = null;
    if (!active.has(state)) return;
    state.target = { ...STILL };
    if (eligible()) schedule();
    else cleanupState(state);
  }

  for (const card of grid.querySelectorAll('[data-iw-card]')) {
    const stage = card.querySelector('.iw-art-stage');
    const art = stage?.querySelector('.iw-miniature');
    if (!stage || !art) continue;
    const glass = doc.createElement('span');
    glass.className = 'iw-lens-glass';
    glass.setAttribute('aria-hidden', 'true');
    const corners = doc.createElement('span');
    corners.className = 'iw-lens-corners';
    corners.setAttribute('aria-hidden', 'true');
    stage.append(glass, corners);
    const state = { stage, art, glass, corners, world: card.dataset.iwCard,
      initialTransform: art.style.transform, rect: null, current: { ...STILL }, target: { ...STILL } };
    states.push(state);
    stage.addEventListener('pointerenter', event => point(state, event), { passive: true, signal });
    stage.addEventListener('pointermove', event => point(state, event), { passive: true, signal });
    stage.addEventListener('pointerleave', () => release(state), { passive: true, signal });
    stage.addEventListener('pointercancel', () => release(state), { passive: true, signal });
  }

  if (!states.length) { life.abort(); return () => {}; }
  grid.setAttribute('data-iw-lens-ready', '');

  // The existing hub owns its global pause button, reduced-motion setting and
  // page visibility. Observe the state instead of installing a competing toggle.
  const preferenceChanged = () => { if (!eligible()) stop(); };
  const pauseObserver = new win.MutationObserver(preferenceChanged);
  pauseObserver.observe(body, { attributes: true, attributeFilter: ['data-motion-paused'] });
  for (const media of [pointer, reduced, contrast]) {
    media.addEventListener('change', preferenceChanged, { signal });
  }
  connection?.addEventListener?.('change', preferenceChanged, { signal });
  doc.addEventListener('visibilitychange', preferenceChanged, { signal });
  // Cached pointer geometry is invalid after scrolling/resizing. Reset rather
  // than running extra geometry reads while the existing world art paints.
  win.addEventListener('scroll', stop, { passive: true, signal });
  win.addEventListener('resize', stop, { passive: true, signal });

  function dispose() {
    life.abort();
    pauseObserver.disconnect();
    stop();
    for (const { glass, corners } of states) { glass.remove(); corners.remove(); }
    grid.removeAttribute('data-iw-lens-ready');
  }

  win.addEventListener('pagehide', event => {
    suspended = true;
    stop();
    if (!event.persisted) dispose();
  }, { signal });
  win.addEventListener('pageshow', () => { suspended = false; }, { signal });
  return dispose;
}

if (typeof document !== 'undefined') mountInteractiveLens();
