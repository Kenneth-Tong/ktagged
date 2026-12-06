/* App initialization */
document.addEventListener('DOMContentLoaded', () => {
  renderFeaturedScroller();
  renderGallerySection();
  navigateTo((window.KTAGGED_DEFAULTS && window.KTAGGED_DEFAULTS.activePage) || 'work');
});
