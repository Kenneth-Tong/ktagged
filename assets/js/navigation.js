/* Navigation between Home, Selected Work, and Booking */
function navigateTo(pageName) {
  const validPage = pageName || 'home';
  document.querySelectorAll('.page-section').forEach((sec) => {
    sec.classList.remove('active');
  });
  const target = document.getElementById('page-' + validPage);
  if (target) {
    target.classList.add('active');
  } else {
    const homeFallback = document.getElementById('page-home');
    if (homeFallback) homeFallback.classList.add('active');
  }
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-nav') === validPage;
    btn.classList.toggle('underline', isCurrent);
    btn.classList.toggle('font-semibold', isCurrent);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
  const menu = document.getElementById('mobile-menu');
  if (menu) {
    menu.classList.toggle('hidden');
  }
}
