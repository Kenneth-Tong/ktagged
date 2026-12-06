function startContinuousScrollEngine() {
  let ticking = false;
  let lastY = window.scrollY || window.pageYOffset || 0;
  let trackOffset = 0;

  function updateScrollEffects() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const deltaY = scrollY - lastY;
    lastY = scrollY;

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
    const homeActive = !homePage || homePage.classList.contains('active');
    if (homeActive) {
      const viewportH = window.innerHeight || 800;

      document.querySelectorAll('.parallax-el').forEach((el) => {
        const speed = parseFloat(el.getAttribute('data-speed') || '0');
        const yOffset = scrollY * speed;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      });

      const ribbonTrack = document.getElementById('horizontal-scroll-track');
      if (ribbonTrack) {
        const halfWidth = ribbonTrack.scrollWidth / 2;
        if (halfWidth > 0) {
          // Move dynamically with scroll delta plus section scroll position
          trackOffset -= deltaY * 0.85;
          const wrapped = ((trackOffset % halfWidth) + halfWidth) % halfWidth;
          ribbonTrack.style.transform = `translate3d(${(-wrapped).toFixed(1)}px, 0, 0)`;
        }
      }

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

  function onScrollOrWheel(e) {
    if (e && typeof e.deltaY === 'number' && Math.abs(e.deltaY) > 0) {
      const ribbonTrack = document.getElementById('horizontal-scroll-track');
      if (ribbonTrack) {
        const halfWidth = ribbonTrack.scrollWidth / 2;
        if (halfWidth > 0) {
          trackOffset -= e.deltaY * 0.35;
          const wrapped = ((trackOffset % halfWidth) + halfWidth) % halfWidth;
          ribbonTrack.style.transform = `translate3d(${(-wrapped).toFixed(1)}px, 0, 0)`;
        }
      }
    }
    if (!ticking) {
      window.requestAnimationFrame(updateScrollEffects);
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScrollOrWheel, { passive: true });
  window.addEventListener('wheel', onScrollOrWheel, { passive: true });
  window.addEventListener('resize', updateScrollEffects, { passive: true });
  updateScrollEffects();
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
