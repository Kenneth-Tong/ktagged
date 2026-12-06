function startContinuousScrollEngine() {
  let ticking = false;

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
        header.classList.add('shadow-sm');
      } else {
        header.classList.remove('shadow-sm');
      }
    }

    const homePage = document.getElementById('page-home');
    const homeActive = homePage && homePage.classList.contains('active');
    if (homeActive) {
      document.querySelectorAll('.parallax-el').forEach(el => {
        const speed = parseFloat(el.getAttribute('data-speed') || '0');
        const yOffset = scrollY * speed;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      });

      const ribbonSection = document.getElementById('scroll-ribbon-section');
      const ribbonTrack = document.getElementById('horizontal-scroll-track');
      if (ribbonSection && ribbonTrack) {
        const rect = ribbonSection.getBoundingClientRect();
        const viewportH = window.innerHeight;
        if (rect.top < viewportH && rect.bottom > 0) {
          const sectionProgress = (viewportH - rect.top) / (viewportH + rect.height);
          const maxShift = Math.max(0, ribbonTrack.scrollWidth - window.innerWidth + 64);
          const translateX = -Math.min(maxShift, Math.max(0, sectionProgress * maxShift * 1.15));
          ribbonTrack.style.transform = `translate3d(${translateX.toFixed(1)}px, 0, 0)`;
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

  updateScrollEffects();
}

function setupScrollObserver() {
  const revealEls = document.querySelectorAll('.reveal-up, .reveal-scale');
  if (!('IntersectionObserver' in window)) {
    revealEls.forEach(el => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -35px 0px'
  });

  revealEls.forEach(el => observer.observe(el));
}
