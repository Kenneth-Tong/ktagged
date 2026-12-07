function startContinuousScrollEngine() {
  const getTrack = () => document.getElementById('horizontal-scroll-track');

  function ensureLoopReady(track) {
    if (!track) return false;
    if (track.dataset.loopReady !== 'true' && track.children.length > 0) {
      track.innerHTML += track.innerHTML;
      track.dataset.loopReady = 'true';
    }
    return track.children.length > 0;
  }

  let currentX = 0;
  let targetX = 0;
  let lastScrollY = window.scrollY || window.pageYOffset || 0;
  let ticking = false;

  function isHomeActive() {
    const homePage = document.getElementById('page-home');
    return !homePage || homePage.classList.contains('active');
  }

  function updateChromeAndParallax() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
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

    if (isHomeActive()) {
      document.querySelectorAll('.parallax-el').forEach((el) => {
        const speed = parseFloat(el.getAttribute('data-speed') || '0');
        const yOffset = scrollY * speed;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      });
    }

    ticking = false;
  }

  function onScroll() {
    const nowScrollY = window.scrollY || window.pageYOffset || 0;
    const deltaY = nowScrollY - lastScrollY;
    lastScrollY = nowScrollY;

    if (isHomeActive()) {
      targetX -= deltaY * 1.4;
    }

    if (!ticking) {
      window.requestAnimationFrame(updateChromeAndParallax);
      ticking = true;
    }
  }

  function onWheel(e) {
    if (isHomeActive() && e && typeof e.deltaY === 'number' && Math.abs(e.deltaY) > 0) {
      targetX -= e.deltaY * 0.45;
    }
  }

  function tickTrack() {
    const track = getTrack();
    if (track && ensureLoopReady(track)) {
      const halfWidth = track.scrollWidth / 2;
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

      currentX += (targetX - currentX) * 0.2;
      track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    }

    window.requestAnimationFrame(tickTrack);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  updateChromeAndParallax();
  window.requestAnimationFrame(tickTrack);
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