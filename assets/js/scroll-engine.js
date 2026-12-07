function startContinuousScrollEngine() {
  const getTrack = () => document.getElementById('horizontal-scroll-track');

  function ensureLoop(track) {
    if (!track) return;
    if (track.dataset.loopReady !== 'true' && track.children.length > 0) {
      track.innerHTML += track.innerHTML;
      track.dataset.loopReady = 'true';
    }
  }

  let currentX = 0;
  let targetX = 0;
  let lastScrollY = window.scrollY;
  let ticking = false;
  let rafId = null;

  function updateChromeAndParallax() {
    const scrollY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0
      ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100))
      : 0;

    const progressBar = document.getElementById('scroll-progress-bar');
    if (progressBar) {
      progressBar.style.width = `${progress}%`;
    }

    const header = document.getElementById('main-header');
    if (header) {
      header.classList.toggle('shadow-xs', scrollY > 14);
      header.classList.toggle('shadow-sm', scrollY > 14);
    }

    const homePage = document.getElementById('page-home');
    const homeActive = !homePage || homePage.classList.contains('active');
    if (homeActive) {
      document.querySelectorAll('.parallax-el').forEach((el) => {
        const speed = parseFloat(el.getAttribute('data-speed') || '0');
        const yOffset = scrollY * speed;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      });
    }

    ticking = false;
  }

  function onScroll() {
    const nowScrollY = window.scrollY;
    const deltaY = nowScrollY - lastScrollY;
    lastScrollY = nowScrollY;

    // Directly shift horizontal target whenever vertical scroll changes
    targetX -= deltaY * 1.5;

    if (!ticking) {
      window.requestAnimationFrame(updateChromeAndParallax);
      ticking = true;
    }
  }

  function stepAnimation() {
    const track = getTrack();
    if (track) {
      ensureLoop(track);
      const halfWidth = track.scrollWidth / 2;

      // Gentle continuous drift + vertical scroll responsiveness
      targetX -= 0.45;

      if (halfWidth > 0) {
        while (targetX <= -halfWidth) {
          targetX += halfWidth;
          currentX += halfWidth;
        }
        while (targetX > 0) {
          targetX -= halfWidth;
          currentX -= halfWidth;
        }
      }

      currentX += (targetX - currentX) * 0.22;
      track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    }

    rafId = window.requestAnimationFrame(stepAnimation);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  updateChromeAndParallax();

  if (rafId) {
    window.cancelAnimationFrame(rafId);
  }
  rafId = window.requestAnimationFrame(stepAnimation);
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
