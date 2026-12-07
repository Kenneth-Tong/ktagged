async function initApp() {
  try {
    // Folders are the source of truth: drop old cached collections/photos so deleted
    // or renamed folders never linger. (Hero picks are kept.)
    ['ktagged_dynamic_collections_v1', 'ktagged_dynamic_photos_v1', 'ktagged_dynamic_hero_v1',
     'ktagged_dynamic_collections_v4', 'ktagged_dynamic_photos_v4'].forEach((k) => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    STUDIO_STATE.inquiries = JSON.parse(localStorage.getItem('ktagged_inquiries_v2') || '[]');
  } catch (e) {
    STUDIO_STATE.inquiries = [];
  }

  // Each step is isolated so one failure can never stop the rest of the page.
  const safe = async (fn) => {
    try { await fn(); } catch (err) { console.error('[init]', fn.name || 'step', err); }
  };

  await safe(function loadData() {
    loadStudioData();
    window.PORTFOLIO_ITEMS = getPhotos();
  });

  const dateInput = document.getElementById('book-date');
  if (dateInput) {
    const upcoming = new Date();
    upcoming.setDate(upcoming.getDate() + 3);
    dateInput.value = upcoming.toISOString().split('T')[0];
  }

  await safe(renderAllDynamicViews);
  await safe(async function syncFolders() {
    if (typeof syncCollectionsFromManifestAndFolders === 'function') await syncCollectionsFromManifestAndFolders(false);
  });
  await safe(async function scrollerFolder() {
    if (typeof discoverScrollerFolderPhotos === 'function') await discoverScrollerFolderPhotos();
  });
  await safe(renderAllDynamicViews);
  await safe(updateInquiryUI);
  await safe(setupScrollObserver);
  await safe(startContinuousScrollEngine);
}

window.addEventListener('DOMContentLoaded', initApp);
