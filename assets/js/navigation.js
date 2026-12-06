/* Navigation between Home, Selected Work, and Booking */
function navigateTo(pageName) {
  document.querySelectorAll('.page-section').forEach((sec) => {
    sec.classList.remove('active');
  });
  const target = document.getElementById('page-' + pageName);
  if (target) {
    target.classList.add('active');
  }
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-nav') === pageName;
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
