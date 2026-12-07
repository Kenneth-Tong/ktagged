/* Page navigation & mobile menu controls */
function switchPage(pageId) {
  document.querySelectorAll('.page-section').forEach((section) => {
    section.classList.remove('active');
  });

  const target = document.getElementById('page-' + pageId);
  if (target) {
    target.classList.add('active');
  }

  document.querySelectorAll('.nav-tab').forEach((tab) => {
    const isActive = tab.getAttribute('data-nav') === pageId;
    tab.classList.toggle('font-semibold', isActive);
    tab.classList.toggle('text-forest', isActive);
    tab.classList.toggle('font-medium', !isActive);
    tab.classList.toggle('text-forest-muted', !isActive);
    const indicator = tab.querySelector('.nav-indicator');
    if (indicator) {
      indicator.classList.toggle('bg-forest-accent', isActive);
      indicator.classList.toggle('bg-transparent', !isActive);
    }
  });

  document.querySelectorAll('.mobile-nav-tab').forEach((tab) => {
    const isActive = tab.getAttribute('data-mobile-nav') === pageId;
    tab.classList.toggle('bg-sage-tint', isActive);
    tab.classList.toggle('font-semibold', isActive);
    tab.classList.toggle('text-forest', isActive);
    tab.classList.toggle('font-medium', !isActive);
    tab.classList.toggle('text-forest-muted', !isActive);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
  const menu = document.getElementById('mobile-menu');
  if (menu) {
    menu.classList.toggle('hidden');
  }
}

function selectPackageAndBook(categoryLabel) {
  switchPage('booking');
  const select = document.getElementById('book-type');
  if (!select) return;
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].text.toLowerCase().includes(categoryLabel.toLowerCase().split(' ')[0])) {
      select.selectedIndex = i;
      break;
    }
  }
}
