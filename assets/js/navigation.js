function switchPage(pageId) {
  document.querySelectorAll('.page-section').forEach((sec) => {
    sec.classList.remove('active');
  });
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add('active');
  document.querySelectorAll('.nav-tab').forEach((tab) => {
    const isMatch = tab.getAttribute('data-nav') === pageId;
    const indicator = tab.querySelector('.nav-indicator');
    if (isMatch) {
      tab.classList.remove('text-forest-muted', 'font-medium');
      tab.classList.add('text-forest', 'font-semibold');
      if (indicator) {
        indicator.classList.remove('bg-transparent');
        indicator.classList.add('bg-forest-accent');
      }
    } else {
      tab.classList.add('text-forest-muted', 'font-medium');
      tab.classList.remove('text-forest', 'font-semibold');
      if (indicator) {
        indicator.classList.add('bg-transparent');
        indicator.classList.remove('bg-forest-accent');
      }
    }
  });
  document.querySelectorAll('.mobile-nav-tab').forEach((tab) => {
    const isMatch = tab.getAttribute('data-mobile-nav') === pageId;
    if (isMatch) {
      tab.classList.add('bg-sage-tint', 'text-forest', 'font-semibold');
      tab.classList.remove('text-forest-muted', 'font-medium');
    } else {
      tab.classList.remove('bg-sage-tint', 'text-forest', 'font-semibold');
      tab.classList.add('text-forest-muted', 'font-medium');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (typeof setupScrollObserver === 'function') setTimeout(setupScrollObserver, 80);
}
function toggleMobileMenu() {
  const menu = document.getElementById('mobile-menu');
  if (menu) menu.classList.toggle('hidden');
}
function selectPackageAndBook(packageName) {
  switchPage('booking');
  setTimeout(() => {
    const select = document.getElementById('book-type');
    if (select) select.value = packageName;
  }, 50);
}
