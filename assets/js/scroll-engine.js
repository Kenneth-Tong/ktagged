function startContinuousScrollEngine() {
  // Make sure no modal/drawer left body locked
  document.documentElement.style.overflowY = 'auto';
  document.body.style.overflowY = 'auto';

  let ticking = false;

  function updateScrollEffects() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const docHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    ) - window.innerHeight;

    const progress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;

    const progressBar = document.getElementById('scroll-progress-bar');
    if (progressBar) {
      progressBar.style.width = `${progress}%`;
    }

    const header = document.getElementById('main-header');
    if (header) {
      header.classList.toggle('shadow-xs', scrollY > 14);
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

      const ribbonSection = document.getElementById('scroll-ribbon-section');
      const ribbonTrack = document.getElementById('horizontal-scroll-track');
      if (ribbonTrack) {
        const halfWidth = ribbonTrack.scrollWidth / 2;
        if (halfWidth > 0) {
          let scrollShift = scrollY * 0.45;
          if (ribbonSection) {
            const rect = ribbonSection.getBoundingClientRect();
            const progressInSection = Math.max(0, (viewportH - rect.top) / (viewportH + Math.max(rect.height, 1)));
            scrollShift = (scrollY * 0.25) + (progressInSection * halfWidth * 0.45);
          }
          const wrapped = scrollShift % halfWidth;
          ribbonTrack.style.transform = `translate3d(${(-wrapped).toFixed(2)}px, 0, 0)`;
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
}

function setupScrollObserver() {
  const revealEls = document.querySelectorAll('.reveal-up, .reveal-scale');
  revealEls.forEach((el) => el.classList.add('is-visible'));
}