function startContinuousScrollEngine() {
  let ticking = false;
  let autoDriftPx = 0;
  let lastTimestamp = null;

  function applyRibbonTransform() {
    const ribbonSection = document.getElementById('scroll-ribbon-section');
    const ribbonTrack = document.getElementById('horizontal-scroll-track');
    if (!ribbonSection || !ribbonTrack) return;

    const viewportH = window.innerHeight;
    const rect = ribbonSection.getBoundingClientRect();
    const halfWidth = ribbonTrack.scrollWidth / 2;
    if (halfWidth <= 0) return;

    let scrollShift = 0;
    if (rect.top < viewportH && rect.bottom > 0) {
      const sectionProgress = Math.max(0, (viewportH - rect.top) / (viewportH + rect.height));
      // Very slow scroll multiplier (0.025 of halfWidth across the entire section scroll)
      scrollShift = sectionProgress * halfWidth * 0.006;
    }

    const totalShift = (scrollShift + autoDriftPx) % halfWidth;
    ribbonTrack.style.transform = `translate3d(${(-totalShift).toFixed(2)}px, 0, 0)`;
  }

  function stepSlowDrift(timestamp) {
    if (lastTimestamp !== null) {
      const dtSec = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
      // Very slow continuous glide (~14 pixels per second)
      autoDriftPx += dtSec * 3.5;
    }
    lastTimestamp = timestamp;
    applyRibbonTransform();
    window.requestAnimationFrame(stepSlowDrift);
  }

  function updateScrollEffects() {
    const scrollY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;

    const progressBar = document.getElementById('scroll-progress-bar');
    if (progressBar) {
      progressBar.style.width = `${progress}%`;
    }

    const header = document.getElementById('main-header');
    if (header) {
      if (scrollY > 14) {
        header.classList.add('shadow-xs');
      } else {
        header.classList.remove('shadow-xs');
      }
    }

    const homePage = document.getElementById('page-home');
    const homeActive = homePage && homePage.classList.contains('active');
    if (homeActive) {
      const viewportH = window.innerHeight;

      document.querySelectorAll('.parallax-el').forEach((el) => {
        const speed = parseFloat(el.getAttribute('data-speed') || '0');
        const yOffset = scrollY * speed;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      });

      applyRibbonTransform();

      const albumsStrip = document.getElementById('featured-albums-strip');
      if (albumsStrip) {
        const rect = albumsStrip.getBoundingClientRect();
        if (rect.top < viewportH && rect.bottom > 0) {
          const centeredRatio = (viewportH * 0.5 - (rect.top + rect.height * 0.5)) / viewportH;
          albumsStrip.querySelectorAll('.collection-card').forEach((card, i) => {
            const direction = i % 2 === 0 ? 1 : -1;
            const driftX = centeredRatio * 10 * direction;
            card.style.transform = `translate3d(${driftX.toFixed(1)}px, 0, 0)`;
          });
        }
      }
    }

    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateScrollEffects);
      ticking = true;
    }
  }, { passive: true });

  window.addEventListener('resize', updateScrollEffects, { passive: true });
  updateScrollEffects();
  window.requestAnimationFrame(stepSlowDrift);
}

function setupScrollObserver() {
  const revealEls = document.querySelectorAll('.reveal-up, .reveal-scale');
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
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -25px 0px'
  });

  revealEls.forEach((el) => observer.observe(el));
}
