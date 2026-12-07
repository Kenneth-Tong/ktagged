/* App startup */
document.addEventListener('DOMContentLoaded', () => {
  if (typeof renderHorizontalScrollRibbon === 'function') {
    renderHorizontalScrollRibbon();
  }
  if (typeof renderFeaturedAlbums === 'function') {
    renderFeaturedAlbums();
  }
  if (typeof renderWorkView === 'function') {
    renderWorkView();
  }
  if (typeof startContinuousScrollEngine === 'function') {
    startContinuousScrollEngine();
  }
  if (typeof setupScrollObserver === 'function') {
    setupScrollObserver();
  }
});
