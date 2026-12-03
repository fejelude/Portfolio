// A document owns at most one entrance. History restores keep their existing view.
const played = Symbol.for('portfolio.home.entrance');
const startupBudget = 2400;
const artworkBudget = 850;

export function playEntrance(loadEffect) {
  const hero = document.querySelector('#home');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  const eligible = () => !document.hidden && !motion.matches;
  const deepLink = location.hash && location.hash !== '#home';
  if (!hero || deepLink || document[played] || !eligible() || navigation?.type === 'back_forward') return;
  document[played] = true;

  // Paint the homepage before fetching any artwork or creating its canvas.
  requestAnimationFrame(() => requestAnimationFrame(async () => {
    const deadline = Math.min(performance.now() + artworkBudget,
      (navigation?.responseEnd ?? 0) + startupBudget);
    if (!eligible() || performance.now() > deadline) return;
    try {
      const effect = await loadEffect();
      if (eligible() && performance.now() <= deadline) start(effect, motion);
    } catch {
      // An enhanced entrance is optional when resources are unavailable.
    }
  }));
}

function start(effect, motion) {
  const canvas = document.createElement('canvas');
  canvas.className = 'home-entrance';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:3010;pointer-events:none';
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowQuality = coarse || navigator.connection?.saveData ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  const renderer = effect.createLilium(ctx, lowQuality);
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'home-entrance-skip';
  skip.textContent = 'Skip animation';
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
    const restoreFocus = document.activeElement === skip;
    skip.remove();
    if (restoreFocus) document.querySelector('#main-content')?.focus({ preventScroll: true });
    // Release the backing store immediately, including on Safari.
    canvas.width = canvas.height = 0;
    renderer.dispose?.();
  }

  function resize() {
    const viewport = window.visualViewport;
    const zoomed = viewport && Math.abs(viewport.scale - 1) > .01;
    const width = Math.round(zoomed ? canvas.clientWidth : viewport?.width || canvas.clientWidth);
    const height = Math.round(zoomed ? innerHeight : viewport?.height || canvas.clientHeight);
    canvas.style.height = zoomed ? '100%' : height + 'px';
    if (!width || !height) return false;
    const dpr = Math.min(devicePixelRatio || 1, lowQuality ? 1.5 : 1.75,
      Math.sqrt(2750000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    layout = effect.composition(width, height);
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
      const interval = last === undefined ? 0 : now - last;
      const behind = interval > 32 || (interval > 24 && spent > 6);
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
  skip.addEventListener('click', stop, options);
  canvas.addEventListener('contextlost', stop, options);
  document.body.append(canvas);
  document.querySelector('.skip-link')?.after(skip);
  if (!skip.isConnected) document.body.prepend(skip);
  frame = requestAnimationFrame(tick);
}
