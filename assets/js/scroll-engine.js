function startContinuousScrollEngine() {
  const getTrack = () => document.getElementById('horizontal-scroll-track');

  function ensureLoop(track) {
    if (!track || track.dataset.loopReady === 'true') return;
    const childCount = track.children.length;
    if (childCount > 0) {
      track.innerHTML += track.innerHTML;
      track.dataset.loopReady = 'true';
    }
  }

  let currentX = 0;
  let targetX = 0;
  let lastScrollY = window.scrollY;
  let scrollDeltaBoost = 0;
  let ticking = false;

  function onScroll() {
    const nowScrollY = window.scrollY;
    const deltaY = nowScrollY - lastScrollY;
    lastScrollY = nowScrollY;

    targetX -= deltaY * 1.1;
    scrollDeltaBoost = Math.min(12, Math.abs(deltaY) * 0.2);

    if (!ticking) {
      window.requestAnimationFrame(() => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0
          ? Math.min(100, Math.max(0, (nowScrollY / docHeight) * 100))
          : 0;

        const progressBar = document.getElementById('scroll-progress-bar');
        if (progressBar) {
          progressBar.style.width = `${progress}%`;
        }

        const header = document.getElementById('main-header');
        if (header) {
          header.classList.toggle('shadow-sm', nowScrollY > 14);
        }

        document.querySelectorAll('.parallax-el').forEach((el) => {
          const speed = parseFloat(el.getAttribute('data-speed') || '0');
          const yOffset = nowScrollY * speed;
          el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
        });

        ticking = false;
      });
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  function animateTrack() {
    const ribbonTrack = getTrack();
    if (ribbonTrack) {
      ensureLoop(ribbonTrack);
      const halfWidth = ribbonTrack.scrollWidth / 2;

      if (Math.abs(scrollDeltaBoost) > 0.01) {
        targetX -= scrollDeltaBoost * 0.15;
        scrollDeltaBoost *= 0.9;
      }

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

      currentX += (targetX - currentX) * 0.14;
      ribbonTrack.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
    }

    window.requestAnimationFrame(animateTrack);
  }

  window.requestAnimationFrame(animateTrack);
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
    threshold: 0.1,
    rootMargin: '0px 0px -35px 0px'
  });

  revealEls.forEach((el) => observer.observe(el));
}
