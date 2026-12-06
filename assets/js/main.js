async function initApp() {
  try {
    ['ktagged_dynamic_collections_v1', 'ktagged_dynamic_photos_v1', 'ktagged_dynamic_hero_v1'].forEach((k) => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    STUDIO_STATE.inquiries = JSON.parse(localStorage.getItem('ktagged_inquiries_v2') || '[]');
  } catch (e) {
    STUDIO_STATE.inquiries = [];
  }

  loadStudioData();
  window.PORTFOLIO_ITEMS = getPhotos();

  const dateInput = document.getElementById('book-date');
  if (dateInput) {
    const upcoming = new Date();
    upcoming.setDate(upcoming.getDate() + 3);
    dateInput.value = upcoming.toISOString().split('T')[0];
  }

  renderAllDynamicViews();

  if (typeof syncCollectionsFromManifestAndFolders === 'function') {
    await syncCollectionsFromManifestAndFolders(false);
  }
  if (typeof discoverScrollerFolderPhotos === 'function') {
    await discoverScrollerFolderPhotos();
  }

  renderAllDynamicViews();
  updateInquiryUI();
  setupScrollObserver();
  startContinuousScrollEngine();
}

window.addEventListener('DOMContentLoaded', initApp);
