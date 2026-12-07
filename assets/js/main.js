async function initApp() {
  try {
    ['ktagged_dynamic_collections_v1', 'ktagged_dynamic_photos_v1', 'ktagged_dynamic_hero_v1',
     'ktagged_dynamic_collections_v4', 'ktagged_dynamic_photos_v4'].forEach((k) => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    STUDIO_STATE.inquiries = JSON.parse(localStorage.getItem('ktagged_inquiries_v2') || '[]');
  } catch (e) {
    STUDIO_STATE.inquiries = [];
  }

  const safe = async (fn) => {
    try { await fn(); } catch (err) { console.error('[init]', fn.name || 'step', err); }
  };

  await safe(function loadData() {
    loadStudioData();
    window.PORTFOLIO_ITEMS = getPhotos();
  });

  if (typeof setupBookingDate === 'function') setupBookingDate();

  await safe(renderAllDynamicViews);
  const scanScroller = safe(async function scrollerFolder() {
    if (typeof discoverScrollerFolderPhotos === 'function') await discoverScrollerFolderPhotos();
  }).then(() => safe(renderAllDynamicViews));
  const scanCollections = safe(async function syncFolders() {
    if (typeof syncCollectionsFromManifestAndFolders === 'function') await syncCollectionsFromManifestAndFolders(false);
  }).then(() => safe(renderAllDynamicViews));

  await safe(updateInquiryUI);
  await safe(setupScrollObserver);
  await safe(startContinuousScrollEngine);
  await Promise.all([scanScroller, scanCollections]);
}

window.addEventListener('DOMContentLoaded', initApp);
