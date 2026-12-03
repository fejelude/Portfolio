// A document owns at most one entrance. History restores keep their existing view.
const played = Symbol.for('portfolio.home.entrance');
const startupBudget = 2400;
const artworkBudget = 850;

export function playEntrance(loadEffect) {
  const hero = document.querySelector('#home');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  const eligible = () => !document.hidden && !motion.matches &&
    scrollY < 24 && (!location.hash || location.hash === '#home');
  if (!hero || document[played] || !eligible() || navigation?.type === 'back_forward') return;
  document[played] = true;

  // Paint the homepage before fetching any artwork or creating its canvas.
  requestAnimationFrame(() => requestAnimationFrame(async () => {
    const deadline = Math.min(performance.now() + artworkBudget,
      (navigation?.responseEnd ?? 0) + startupBudget);
    if (!eligible() || performance.now() > deadline) return;
    try {
      const effect = await loadEffect();
      if (eligible() && performance.now() <= deadline) start(hero, effect, motion);
    } catch {
      // An enhanced entrance is optional when resources are unavailable.
    }
  }));
}

function start(hero, effect, motion) {
  const canvas = document.createElement('canvas');
  canvas.className = 'home-entrance';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:11;pointer-events:none';
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowQuality = coarse || navigator.connection?.saveData ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  const renderer = effect.createLilium(ctx, lowQuality);
  const stage = hero.querySelector('#world-stage');
  const identity = hero.querySelector('#hero-terminal');
  const listeners = new AbortController();
  const options = { passive: true, signal: listeners.signal };
  let frame = 0;
  let layout;
  let dirty = true;
  let began;
  let last;
  let slow = 0;
  let quality = 0;

  function stop() {
    listeners.abort();
    cancelAnimationFrame(frame);
    canvas.remove();
    // Release the backing store immediately, including on Safari.
    canvas.width = canvas.height = 0;
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return false;
    const dpr = Math.min(devicePixelRatio || 1, lowQuality ? 1.5 : 1.75,
      Math.sqrt(2750000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    layout = effect.composition(width, height, stage?.getBoundingClientRect(),
      identity?.getBoundingClientRect());
    dirty = false;
    return true;
  }

  function tick(now) {
    began ??= now;
    const time = (now - began) / 1000;
    if (time >= effect.duration || (dirty && !resize())) {
      stop();
      return;
    }
    try {
      const paintStart = performance.now();
      renderer.draw(time, layout);
      const spent = performance.now() - paintStart;
      const behind = last !== undefined && now - last > 24 && spent > 6;
      slow = behind ? slow + 1 : Math.max(0, slow - 1);
      if (slow >= 7 && quality < 2) {
        if (quality === 0) renderer.reduceDust();
        else renderer.reduceDetail();
        quality++;
        slow = 0;
      }
      last = now;
      frame = requestAnimationFrame(tick);
    } catch {
      stop();
    }
  }

  motion.addEventListener('change', event => { if (event.matches) stop(); }, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, options);
  window.addEventListener('pagehide', stop, options);
  window.addEventListener('resize', () => { dirty = true; }, options);
  window.visualViewport?.addEventListener('resize', () => { dirty = true; }, options);
  window.addEventListener('scroll', () => {
    if (scrollY > Math.min(180, innerHeight * .27)) stop();
  }, options);
  canvas.addEventListener('contextlost', stop, options);
  document.body.append(canvas);
  frame = requestAnimationFrame(tick);
}
