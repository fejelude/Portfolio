// Journey trace: the site's existing fictional worlds, tracked as real page
// landmarks. No animation loop, input interception, or changes to navigation.
export const JOURNEY_CHAPTERS = Object.freeze([
  Object.freeze({ id: 'home', title: 'Prologue', color: '#c7a9ff' }),
  Object.freeze({ id: 'garage', title: 'Garage', color: '#c7a9ff' }),
  Object.freeze({ id: 'interactives-entry', title: 'Interactives', color: '#a8baff' }),
  Object.freeze({ id: 'tourbillon', title: 'Tourbillon', color: '#91c9ec' }),
  Object.freeze({ id: 'render-gateway', title: 'Render', color: '#ecc58c' }),
  Object.freeze({ id: 'sofra-project', title: 'Sofra', color: '#efadc9' }),
  Object.freeze({ id: 'about', title: 'About me', color: '#d3cddc' }),
  Object.freeze({ id: 'roblox-creations', title: 'Creations', color: '#b9a0ef' }),
  Object.freeze({ id: 'services', title: 'Services', color: '#a1dfd9' }),
  Object.freeze({ id: 'learning', title: 'Workshop', color: '#b0b6ff' }),
  Object.freeze({ id: 'goals', title: 'Roadmap', color: '#a6e4b5' }),
  Object.freeze({ id: 'contact', title: 'Contact', color: '#c7a9ff' }),
  Object.freeze({ id: 'surprise', title: 'Click me', color: '#efadc9' })
]);

// Track values are clamped for rubber-band overscroll and short documents.
export function journeyProgress(scrollTop, maxScroll) {
  if (!Number.isFinite(scrollTop) || !Number.isFinite(maxScroll) || maxScroll <= 0) return 0;
  return Math.max(0, Math.min(1, scrollTop / maxScroll));
}

// Use a stable reading line below the fixed header, not percentage visible:
// several chapters are much taller than the viewport. The final landmark
// remains discoverable even if it is shorter than the viewport.
export function chapterAt(anchors, scrollTop, viewportHeight, maxScroll) {
  if (!anchors.length) return null;
  if (maxScroll > 0 && scrollTop >= maxScroll - 2) return anchors.at(-1);
  const readingLine = Math.max(0, scrollTop) + Math.max(0, viewportHeight) * 0.36;
  let chapter = anchors[0];
  for (const anchor of anchors) {
    if (anchor.top > readingLine) break;
    chapter = anchor;
  }
  return chapter;
}

export function mountPortfolioMotion(doc = document, win = doc.defaultView) {
  const header = doc.querySelector('header.has-desktop-nav');
  const brand = header?.querySelector('.nav-brand');
  const main = doc.getElementById('main-content');
  if (!doc.body?.classList.contains('feje-world-home') || !header || !brand ||
      !main || header.hasAttribute('data-pm-journey')) return () => {};

  const landmarks = JOURNEY_CHAPTERS.flatMap((chapter, index) => {
    const element = doc.getElementById(chapter.id);
    return element ? [{ ...chapter, index, element }] : [];
  });
  if (!landmarks.length) return () => {};

  const life = new win.AbortController();
  const signal = life.signal;
  const trace = doc.createElement('span');
  const fill = doc.createElement('span');
  const tag = doc.createElement('span');
  trace.className = 'pm-journey-trace';
  fill.className = 'pm-journey-fill';
  trace.setAttribute('aria-hidden', 'true');
  trace.append(fill);
  tag.className = 'pm-chapter-tag';
  tag.setAttribute('aria-hidden', 'true');
  const code = doc.createElement('span');
  code.className = 'pm-chapter-index';
  const title = doc.createElement('span');
  title.className = 'pm-chapter-title';
  tag.append(code, title);
  brand.append(tag);
  header.append(trace);
  header.setAttribute('data-pm-journey', '');

  // An existing navigation item gets the standard current-location state,
  // never a synthetic click or history change. Each nav keeps its own state.
  const ids = new Set(landmarks.map(({ id }) => id));
  const links = [...header.querySelectorAll('nav a[href^="#"]')].flatMap(link => {
    const id = link.getAttribute('href').slice(1);
    const original = link.getAttribute('aria-current');
    return ids.has(id) && (original === null || original === 'location')
      ? [{ link, id, original }] : [];
  });
  const nativeTimeline = Boolean(win.CSS?.supports('animation-timeline', 'scroll(root block)'));

  let anchors = [], viewport = 0, maxScroll = 0, activeId = null;
  let frame = 0, needsMeasure = true, suspended = false, observer;
  let displayedProgress = -1;

  function measure(scrollTop) {
    const root = doc.scrollingElement || doc.documentElement;
    viewport = doc.documentElement.clientHeight || win.innerHeight;
    maxScroll = Math.max(0, root.scrollHeight - viewport);
    anchors = landmarks.flatMap(landmark => {
      const rect = landmark.element.getBoundingClientRect();
      return rect.height > 0 && Number.isFinite(rect.top)
        ? [{ ...landmark, top: rect.top + scrollTop }] : [];
    }).sort((a, b) => a.top - b.top);
    needsMeasure = false;
  }

  function setChapter(chapter) {
    if (!chapter || chapter.id === activeId) return;
    activeId = chapter.id;
    header.style.setProperty('--pm-chapter-color', chapter.color);
    header.setAttribute('data-pm-chapter', chapter.id);
    code.textContent = String(chapter.index + 1).padStart(2, '0');
    title.textContent = chapter.title;
    for (const { link, id } of links) {
      if (id === activeId) link.setAttribute('aria-current', 'location');
      else if (link.getAttribute('aria-current') === 'location') link.removeAttribute('aria-current');
    }
  }

  function paint() {
    frame = 0;
    if (signal.aborted || suspended || doc.hidden) return;
    const scrollTop = win.scrollY;
    if (needsMeasure) measure(scrollTop);
    setChapter(chapterAt(anchors, scrollTop, viewport, maxScroll));
    if (!nativeTimeline) {
      // Native scroll timelines run on supported engines. The fallback writes
      // one transform only when it changes; it never forces layout per scroll.
      const progress = journeyProgress(scrollTop, maxScroll);
      if (progress !== displayedProgress) {
        fill.style.setProperty('--pm-progress', String(progress));
        displayedProgress = progress;
      }
    }
  }

  function schedule() {
    if (!frame && !signal.aborted && !suspended && !doc.hidden) {
      frame = win.requestAnimationFrame(paint);
    }
  }

  function invalidate() {
    needsMeasure = true;
    schedule();
  }

  function cancel() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
  }

  function dispose() {
    life.abort();
    cancel();
    observer?.disconnect();
    trace.remove();
    tag.remove();
    header.removeAttribute('data-pm-journey');
    header.removeAttribute('data-pm-chapter');
    header.style.removeProperty('--pm-chapter-color');
    for (const { link, original } of links) {
      if (original === null) link.removeAttribute('aria-current');
      else link.setAttribute('aria-current', original);
    }
  }

  // Layout reads only on actual size changes, not every scroll. Content can
  // change size when lazy media or fonts arrive, including on mobile.
  if (win.ResizeObserver) {
    observer = new win.ResizeObserver(invalidate);
    observer.observe(main);
    for (const { element } of landmarks) observer.observe(element);
  }
  win.addEventListener('scroll', schedule, { passive: true, signal });
  win.addEventListener('resize', invalidate, { passive: true, signal });
  win.addEventListener('load', invalidate, { once: true, signal });
  win.visualViewport?.addEventListener('resize', invalidate, { passive: true, signal });
  doc.fonts?.ready.then(() => { if (!signal.aborted) invalidate(); });
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) cancel();
    else invalidate();
  }, { signal });
  win.addEventListener('pagehide', event => {
    suspended = true;
    cancel();
    if (!event.persisted) dispose();
  }, { signal });
  win.addEventListener('pageshow', () => {
    suspended = false;
    invalidate();
  }, { signal });

  paint();
  return dispose;
}

if (typeof document !== 'undefined') {
  // The entry point is a deferred module loaded once by the homepage.
  // Let the existing header controller finish its DOMContentLoaded setup.
  if (document.readyState === 'complete') mountPortfolioMotion();
  else document.addEventListener('DOMContentLoaded', () => mountPortfolioMotion(), { once: true });
}
