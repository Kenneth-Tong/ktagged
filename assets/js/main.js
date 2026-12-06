function initApp() {
  try {
    STUDIO_STATE.inquiries = JSON.parse(localStorage.getItem('ktagged_inquiries_v2') || '[]');
  } catch (e) {
    STUDIO_STATE.inquiries = [];
  }

  const dateInput = document.getElementById('book-date');
  if (dateInput) {
    const upcoming = new Date();
    upcoming.setDate(upcoming.getDate() + 3);
    dateInput.value = upcoming.toISOString().split('T')[0];
  }

  renderGallery();
  renderFeaturedAlbums();
  renderRibbon();
  updateInquiryUI();
  setupScrollObserver();
  startContinuousScrollEngine();
}

window.addEventListener('DOMContentLoaded', initApp);
