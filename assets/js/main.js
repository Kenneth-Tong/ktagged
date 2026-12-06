/* App initialization */
document.addEventListener('DOMContentLoaded', () => {
  renderFeaturedScroller();
  renderGallerySection();
  const initialPage = (window.KTAGGED_DEFAULTS && window.KTAGGED_DEFAULTS.activePage) || 'home';
  navigateTo(initialPage);
});
