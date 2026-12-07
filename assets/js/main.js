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

  // Booking date: today or later only (local time), defaulting to 3 days out.
  if (typeof setupBookingDate === 'function') setupBookingDate();

  // Show what we already have, then run the two folder scans at the same time
  // (they used to run one after the other) and repaint as each one finishes.
  await safe(renderAllDynamicViews);
  const scanScroller = safe(async function scrollerFolder() {
    if (typeof discoverScrollerFolderPhotos === 'function') await discoverScrollerFolderPhotos();
  }).then(() => safe(renderAllDynamicViews));
  const scanCollections = safe(async function syncFolders() {
    if (typeof syncCollectionsFromManifestAndFolders === 'function') await syncCollectionsFromManifestAndFolders(false);
  }).then(() => safe(renderAllDynamicViews));

  // Start the ribbon right away; it picks up photos as soon as they arrive.
  await safe(updateInquiryUI);
  await safe(setupScrollObserver);
  await safe(startContinuousScrollEngine);
  await Promise.all([scanScroller, scanCollections]);
}

window.addEventListener('DOMContentLoaded', initApp);
