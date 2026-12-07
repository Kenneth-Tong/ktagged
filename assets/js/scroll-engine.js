/* ==========================================================================
   Continuous Archive scroll engine
   - Drifts slowly on its own when the page is idle
   - Speeds up / reverses with the page scroll (down = left, up = right)
   - Seamless loop, safe against late-loaded photos and re-rendered galleries
   ========================================================================== */

(function () {
  'use strict';

  /* ---- Tuning ---------------------------------------------------------- */
  const IDLE_SPEED  = 16;    // px per second while nobody is scrolling (raise to speed up)
  const SCROLL_GAIN = 1.4;   // how strongly page scrolling pushes the ribbon
  const SCROLL_EASE = 0.12;  // how quickly that push settles (0-1, per frame)
  const MAX_IMPULSE = 1800;  // cap so a huge flick can't fling it off
  const MAX_DT      = 0.05;  // clamp frame time (tab switches, lag spikes)

  let engineStarted = false;

  function startContinuousScrollEngine() {
    if (engineStarted) return;       // safe to call from main.js as well
    engineStarted = true;

    const reduceMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let track = null;
    let loopWidth = 0;        // width of ONE set of photos (incl. trailing gap)
    let pos = 0;              // how far the ribbon has travelled left
    let impulse = 0;          // pending push from page scrolling
    let ribbonVisible = true; // only animate while on screen
    let lastTime = 0;
    let rebuildQueued = false;
    let lastScrollY = window.scrollY || window.pageYOffset || 0;
    let chromeTicking = false;

    const getTrack = () => document.getElementById('horizontal-scroll-track');

    function isHomeActive() {
      const home = document.getElementById('page-home');
      return !home || home.classList.contains('active');
    }

    /* ---- Build the seamless loop ------------------------------------- */
    function rebuild() {
      rebuildQueued = false;
      track = getTrack();
      if (!track) return;

      const items = Array.from(track.children).filter((n) => !n.hasAttribute('data-loop-clone'));
      if (!items.length) { loopWidth = 0; return; }

      // Flex items love to shrink to fit the container, which collapses the
      // ribbon to one screen wide. Force natural size.
      track.style.width = 'max-content';
      items.forEach((el) => { el.style.flexShrink = '0'; });

      const first = items[0];
      const last = items[items.length - 1];
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const setWidth = last.offsetLeft + last.offsetWidth - first.offsetLeft + gap;
      if (setWidth < 50) { loopWidth = 0; return; } // hidden page / not laid out yet

      // Nothing changed since the last build? Keep the existing clones.
      // (Rebuilding re-creates every image node, which is what causes stutter.)
      const sig = `${items.length}|${Math.round(setWidth)}|${window.innerWidth}`;
      if (track.dataset.loopSig === sig && track.querySelector('[data-loop-clone]')) {
        loopWidth = setWidth;
        return;
      }

      track.querySelectorAll('[data-loop-clone]').forEach((n) => n.remove());
      loopWidth = setWidth;

      // Enough copies that the right edge is never visible, even when wrapped.
      const copies = Math.max(1, Math.ceil(window.innerWidth / setWidth));
      for (let c = 0; c < copies; c++) {
        items.forEach((el) => {
          const clone = el.cloneNode(true);
          clone.setAttribute('data-loop-clone', 'true');
          clone.setAttribute('aria-hidden', 'true');
          track.appendChild(clone);
        });
      }

      track.dataset.loopSig = sig;
      track.dataset.loopReady = 'true';
      if (mutationObserver) mutationObserver.takeRecords(); // ignore our own edits
    }

    function queueRebuild() {
      if (rebuildQueued) return;
      rebuildQueued = true;
      window.requestAnimationFrame(rebuild);
    }

    // Photos get injected by another script, so watch for them.
    const mutationObserver = new MutationObserver((records) => {
      const external = records.some((r) =>
        Array.from(r.addedNodes).concat(Array.from(r.removedNodes))
          .some((n) => !(n.nodeType === 1 && n.hasAttribute('data-loop-clone'))));
      if (external) queueRebuild();
    });

    function attachToTrack() {
      const t = getTrack();
      if (!t) return false;
      mutationObserver.observe(t, { childList: true });
      t.style.willChange = 'transform';
      queueRebuild();
      return true;
    }

    /* ---- Frame loop -------------------------------------------------- */
    function frame(now) {
      window.requestAnimationFrame(frame);

      const dt = lastTime ? Math.min(MAX_DT, (now - lastTime) / 1000) : 0;
      lastTime = now;

      if (!track || !track.isConnected) { track = getTrack(); }
      if (!track || !ribbonVisible || !isHomeActive()) { impulse = 0; return; }

      if (!loopWidth) { queueRebuild(); return; }

      const idle = reduceMotion ? 0 : IDLE_SPEED;
      const push = impulse * SCROLL_EASE;
      impulse -= push;

      pos += idle * dt + push;
      pos = ((pos % loopWidth) + loopWidth) % loopWidth;

      track.style.transform = `translate3d(${(-pos).toFixed(2)}px, 0, 0)`;
    }

    /* ---- Page chrome: progress bar, header shadow, parallax ----------- */
    function updateChromeAndParallax() {
      chromeTicking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0
        ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;

      const bar = document.getElementById('scroll-progress-bar');
      if (bar) bar.style.width = `${progress}%`;

      const header = document.getElementById('main-header');
      if (header) {
        header.classList.toggle('shadow-xs', scrollY > 14);
        header.classList.toggle('shadow-sm', scrollY > 14);
      }

      if (isHomeActive()) {
        document.querySelectorAll('.parallax-el').forEach((el) => {
          const speed = parseFloat(el.getAttribute('data-speed') || '0');
          el.style.transform = `translate3d(0, ${(scrollY * speed).toFixed(1)}px, 0)`;
        });
      }
    }

    function onScroll() {
      const y = window.scrollY || window.pageYOffset || 0;
      const deltaY = y - lastScrollY;
      lastScrollY = y;

      // Scrolling down pushes the ribbon left, scrolling up pushes it right.
      if (ribbonVisible && isHomeActive()) {
        impulse = Math.max(-MAX_IMPULSE, Math.min(MAX_IMPULSE, impulse + deltaY * SCROLL_GAIN));
      }

      if (!chromeTicking) {
        chromeTicking = true;
        window.requestAnimationFrame(updateChromeAndParallax);
      }
    }

    /* ---- Wire everything up ------------------------------------------ */
    // Only animate while the ribbon is on screen (also re-measures when the
    // Home page is switched back on, since hidden pages measure as 0 wide).
    const section = document.getElementById('scroll-ribbon-section');
    if (section && 'IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        ribbonVisible = entries[0].isIntersecting;
        if (ribbonVisible) queueRebuild();
      }, { rootMargin: '150px 0px' }).observe(section);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', queueRebuild);
    window.addEventListener('load', queueRebuild);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueRebuild);

    // The track may not exist / be filled yet if other scripts run later.
    if (!attachToTrack()) {
      const wait = setInterval(() => { if (attachToTrack()) clearInterval(wait); }, 200);
      setTimeout(() => clearInterval(wait), 10000);
    }

    updateChromeAndParallax();
    window.requestAnimationFrame(frame);
  }

  /* ---- Reveal-on-scroll animations ------------------------------------ */
  function setupScrollObserver() {
    // navigation.js calls this again after every page switch, so it must be
    // safe to run repeatedly: it only picks up elements not yet revealed.
    const revealEls = document.querySelectorAll(
      '.reveal-up:not(.is-visible), .reveal-scale:not(.is-visible)');
    if (!('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -25px 0px' });

    revealEls.forEach((el) => observer.observe(el));
  }

  // Keep the global names main.js already calls...
  window.startContinuousScrollEngine = startContinuousScrollEngine;
  window.setupScrollObserver = setupScrollObserver;

  // ...and also start by itself, so it works even if nothing calls them.
  // (The engine ignores a second start; the reveal observer is repeat-safe.)
  function autoStart() {
    startContinuousScrollEngine();
    setupScrollObserver();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoStart);
  } else {
    autoStart();
  }
})();
