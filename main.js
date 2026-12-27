/* -- Core startup logic: lighter effects, cleaner navigation, and safe interactions. -- */

(() => {
  const isHome = location.pathname === '/' || /\/index(?:\.html)?\/?$/i.test(location.pathname);
  // Cold fragment navigation can begin before the browser has laid out the
  // sections above it. Keep the initial jump instant and resolve its final
  // position once. Never take scrolling back from the visitor or history.
  const hash = location.hash;
  const initialSection = isHome && hash && document.getElementById(hash.slice(1));
  if (initialSection && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    const watch = new AbortController();
    const { signal } = watch;
    const finish = () => {
      watch.abort();
      root.style.scrollBehavior = previous;
    };
    root.style.scrollBehavior = 'auto';
    for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown', 'hashchange', 'pagehide']) {
      window.addEventListener(event, finish, { capture: true, passive: true, signal });
    }
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (location.hash === hash && initialSection.isConnected) {
        initialSection.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
      finish();
    }), { once: true, signal });
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const saveData = Boolean(navigator.connection?.saveData);
  const lowMemory = Number.isFinite(navigator.deviceMemory) && navigator.deviceMemory <= 4;
  const lowCpu = Number.isFinite(navigator.hardwareConcurrency) && navigator.hardwareConcurrency <= 4;
  const compactViewport = window.matchMedia('(max-width: 900px)').matches;
  const lightweightMode = reducedMotion || coarsePointer || saveData || lowMemory || lowCpu || compactViewport;

  window.__fejePerformanceProfile = Object.freeze({ lightweightMode, reducedMotion, isHome });

  // The fullscreen LiquidEther WebGL simulation was the most expensive effect
  // on the portfolio homepage. Keep the same dark/purple atmosphere with a
  // first-paint CSS background instead of continuously rendering a fluid sim.
  if (isHome && typeof window.LiquidEther === 'function') {
    const style = document.createElement('style');
    style.id = 'feje-performance-layer';
    style.textContent = `
      #liquid-ether-bg.feje-static-ether {
        background:
          radial-gradient(circle at 18% 18%, rgba(67,56,202,.19), transparent 35%),
          radial-gradient(circle at 82% 26%, rgba(59,7,100,.23), transparent 38%),
          radial-gradient(circle at 52% 88%, rgba(92,54,160,.10), transparent 36%),
          linear-gradient(180deg, #080810 0%, #07070d 54%, #050508 100%);
      }
      #liquid-ether-bg.feje-static-ether::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(120deg, rgba(255,255,255,.015), transparent 26%, rgba(167,139,250,.018) 62%, transparent 82%);
        pointer-events: none;
      }
      main > section:not(.hero-section) {
        content-visibility: auto;
        contain-intrinsic-size: 760px;
      }
      /* Lightweight mode skips the ScrollReveal controller, so make the
         content visible explicitly instead of leaving its CSS at opacity: 0. */
      .scroll-reveal {
        opacity: 1 !important;
        transform: none !important;
        filter: none !important;
      }
      .blur-text, .tilted-card, .magnet-btn { will-change: auto !important; }
    `;
    document.head.appendChild(style);

    window.LiquidEther = function LightweightPortfolioEther(container) {
      container?.classList.add('feje-static-ether');
      return {
        pause() {},
        resume() {},
        destroy() {}
      };
    };
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  const logoText = document.querySelector('#nav-logo-text');
  const profile = window.__fejePerformanceProfile || { lightweightMode: false, reducedMotion: false, isHome: false };
  const allowDecorativeMotion = !profile.lightweightMode && !profile.isHome;

  const navLinks = document.querySelector('.nav-links');

  function enhanceLegacyNavigation(nav) {
    if (!nav) return;

    // This is the compact menu on modern pages; its Workshop and Goals
    // links must stay accessible even though desktop puts them under More.
    // Retire the old game entry even when another page has cached navigation.
    nav.querySelectorAll('a[href*="Arcade"], a[href="/arcade"]').forEach((link) => {
      link.href = '/#surprise';
      link.textContent = 'Click me';
      link.classList.remove('nav-arcade-link');
    });
    const simulationDropdown = nav.querySelector(':scope > .dropdown');
    if (simulationDropdown) simulationDropdown.remove();

    if (!nav.querySelector('.sofra-panel-link')) {
      const sofraLink = document.createElement('a');
      sofraLink.href = '/sofra';
      sofraLink.className = 'sofra-panel-link';
      sofraLink.textContent = 'Sofra Panel';
      const contactLink = nav.querySelector('.btn-primary');
      nav.insertBefore(sofraLink, contactLink || null);
    }
  }

  enhanceLegacyNavigation(navLinks);

  const navStyle = document.createElement('style');
  navStyle.id = 'feje-clean-nav-style';
  navStyle.textContent = `
    .nav-links .sofra-panel-link {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 13px;
      border-radius: 999px;
      color: #ffe9f3;
      border: 1px solid rgba(244,167,194,.22);
      background: linear-gradient(135deg, rgba(244,167,194,.13), rgba(198,168,255,.09));
      box-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 8px 26px rgba(244,167,194,.06);
    }
    .nav-links .sofra-panel-link:hover {
      color: #fff;
      border-color: rgba(255,203,225,.42);
      background: linear-gradient(135deg, rgba(244,167,194,.22), rgba(198,168,255,.14));
      box-shadow: 0 10px 30px rgba(244,167,194,.12);
    }
    @media (min-width: 901px) {
      .nav-links { gap: clamp(12px, 1.5vw, 24px); }
      .nav-links > a { white-space: nowrap; }
    }
  `;
  document.head.appendChild(navStyle);

  const desktopDisclosure = document.querySelector('.desktop-nav-disclosure');
  if (desktopDisclosure) {
    const trigger = desktopDisclosure.querySelector('button');
    const popover = document.getElementById(trigger.getAttribute('aria-controls'));
    const links = [...popover.querySelectorAll('a')];

    const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => {
      trigger.setAttribute('aria-expanded', String(open));
      popover.setAttribute('aria-hidden', String(!open));
      popover.inert = !open;
    };

    trigger.addEventListener('click', () => {
      trigger.focus({ preventScroll: true });
      setOpen(!isOpen());
    });

    desktopDisclosure.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        event.preventDefault();
        trigger.focus({ preventScroll: true });
        setOpen(false);
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
        const index = links.indexOf(document.activeElement);
        const nextLink = event.key === 'ArrowDown'
          ? links[index + 1] || links[0]
          : links[index - 1] || links.at(-1);
        nextLink.focus();
      }
    });

    desktopDisclosure.addEventListener('focusout', (event) => {
      // A pointer click can briefly clear focus before WebKit dispatches click.
      if (event.relatedTarget && !desktopDisclosure.contains(event.relatedTarget)) {
        setOpen(false);
      }
    });

    popover.addEventListener('click', (event) => {
      if (!event.target.closest('a')) return;
      trigger.focus({ preventScroll: true });
      setOpen(false);
    });

    document.addEventListener('click', (event) => {
      if (isOpen() && !desktopDisclosure.contains(event.target)) setOpen(false);
    });

    window.matchMedia('(width > 900px)').addEventListener('change', () => setOpen(false));
  }

  if (logoText && typeof window.ShinyText === 'function' && allowDecorativeMotion) {
    new window.ShinyText(logoText, {
      text: 'Itsmefeje',
      speed: 3,
      color: '#b5b5b5',
      shineColor: '#ffffff',
      pauseOnHover: true
    });
  } else if (logoText) {
    logoText.textContent = 'Itsmefeje';
  }

  // Tilt/magnet/blur effects are decorative. On touch, reduced-motion, data
  // saver, or lower-power devices, skipping their RAF listeners makes the site
  // noticeably calmer without removing any content or functionality.
  if (allowDecorativeMotion && typeof window.initReactBits === 'function') {
    const hasReactBitsTargets = document.querySelector('.tilted-card, .magnet-btn, .blur-text, .scroll-reveal');
    if (hasReactBitsTargets) window.initReactBits(document);
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('active'));
    document.querySelectorAll('.scroll-reveal').forEach((el) => el.classList.add('is-revealed'));
  }

  const revealTargets = document.querySelectorAll('.reveal');
  if (allowDecorativeMotion && revealTargets.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('active');
        observer.unobserve(entry.target);
      });
    }, {
      root: null,
      rootMargin: '0px',
      threshold: 0.1
    });
    revealTargets.forEach((el) => observer.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('active'));
  }

  // Spotlight tracking is useful on a mouse, but touchmove listeners on every
  // card add needless work while scrolling. Limit it to full desktop mode.
  if (allowDecorativeMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      let ticking = false;
      card.addEventListener('mousemove', (event) => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`);
          card.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`);
          ticking = false;
        });
      }, { passive: true });
    });
  }

  const mobileBtn = document.querySelector('.mobile-toggle');

  if (mobileBtn && navLinks) {
    const compact = window.matchMedia('(max-width: 900px)');
    if (!navLinks.id) navLinks.id = 'mobile-navigation';
    mobileBtn.setAttribute('aria-controls', navLinks.id);

    const setExpanded = (open, { returnFocus = false } = {}) => {
      // Move focus *before* a closing panel becomes inert, not after.
      if (returnFocus) mobileBtn.focus({ preventScroll: true });
      navLinks.classList.toggle('active', open);
      mobileBtn.classList.toggle('open', open);
      mobileBtn.setAttribute('aria-expanded', String(open));
      navLinks.inert = compact.matches && !open;
    };
    const expanded = () => mobileBtn.getAttribute('aria-expanded') === 'true';
    const inMenu = (node) => navLinks.contains(node) || mobileBtn.contains(node);

    setExpanded(false);
    mobileBtn.addEventListener('click', () => setExpanded(!expanded()));
    navLinks.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link || !expanded() || event.defaultPrevented ||
          event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const href = link.getAttribute('href');
      // Make native fragment navigation focus the destination, even when it
      // is a plain section. The browser still handles the URL and Back button.
      const destination = href.startsWith('#') && document.getElementById(href.slice(1));
      if (destination && !destination.hasAttribute('tabindex') && destination.tabIndex === -1) {
        destination.setAttribute('tabindex', '-1');
      }
      setExpanded(false, { returnFocus: !destination && navLinks.contains(document.activeElement) });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && expanded() && !event.defaultPrevented) {
        event.preventDefault();
        setExpanded(false, { returnFocus: true });
      }
    });
    document.addEventListener('focusin', (event) => {
      if (expanded() && !inMenu(event.target)) setExpanded(false);
    });
    document.addEventListener('click', (event) => {
      if (expanded() && !inMenu(event.target)) {
        setExpanded(false, { returnFocus: navLinks.contains(document.activeElement) });
      }
    });
    compact.addEventListener('change', () => setExpanded(false));
    window.addEventListener('pageshow', () => setExpanded(false));
  }

  const yearSpan = document.getElementById('year');
  if (yearSpan) yearSpan.textContent = String(new Date().getFullYear());

  // Keep fragment navigation native: shareable URLs, back/forward, modified
  // clicks and sequential keyboard navigation all follow the browser defaults.
  const copyDiscord = document.getElementById('copy-discord');
  const discordVal = document.getElementById('discord-val');
  if (copyDiscord && discordVal) {
    const original = discordVal.textContent;
    const username = original.replace(/^\s*@\s*/, '').trim();
    const label = copyDiscord.querySelector('.label');
    const originalLabel = label?.textContent;
    const status = document.getElementById('discord-copy-status');
    let copying = false;
    let resetFeedback = 0;

    copyDiscord.addEventListener('click', async () => {
      if (copying) return;
      copying = true;
      clearTimeout(resetFeedback);
      try {
        await navigator.clipboard.writeText(username);
        discordVal.textContent = 'Copied!';
        if (label) label.textContent = originalLabel;
        copyDiscord.classList.add('copied');
        if (status) status.textContent = 'Discord username copied.';
        resetFeedback = setTimeout(() => {
          discordVal.textContent = original;
          copyDiscord.classList.remove('copied');
          if (status) status.textContent = '';
        }, 2000);
      } catch {
        // Clipboard permissions vary by browser/context. Leave the actual
        // username selected for a manual copy; never report false success.
        discordVal.textContent = username;
        copyDiscord.classList.remove('copied');
        if (label) label.textContent = 'Copy manually';
        if (status) status.textContent = 'Automatic copy unavailable. Copy the Discord username manually: ' + username;
        const range = document.createRange();
        range.selectNodeContents(discordVal);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      } finally {
        copying = false;
      }
    });
  }
});

