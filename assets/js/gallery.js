/* Dynamic Scroll Ribbon, Featured Albums, Collections & Lightbox Engine */
const StudioGalleryState = {
  viewMode: 'collections', // 'collections' | 'photos'
  selectedCollectionId: null,
  selectedSubcollection: 'All',
  selectedPhotoCategory: 'All',
  lightboxItems: [],
  lightboxIndex: 0
};

function cleanFilenameLabel(filename) {
  if (!filename) return 'Studio Frame';
  let name = String(filename);
  try {
    name = decodeURIComponent(name);
  } catch (e) {}
  return name
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function getAllStudioCollections() {
  const manifest = window.COLLECTIONS_MANIFEST || { collections: [] };
  const baseFolder = manifest.baseFolder || 'assets/img/collections';
  const portfolioItems = Array.isArray(window.PORTFOLIO_ITEMS) ? window.PORTFOLIO_ITEMS : [];

  return (manifest.collections || []).map((col) => {
    const title = col.title || cleanFilenameLabel(col.folderName || col.id);
    const subcollections = (col.subcollections || []).map((sub) => ({
      id: sub.id || sub.folderName,
      title: sub.title || cleanFilenameLabel(sub.folderName || sub.id),
      files: sub.files || []
    }));

    const folderItems = (col.files || []).map((fn, idx) => ({
      id: `${col.id}-root-${idx}`,
      title: cleanFilenameLabel(fn),
      collectionId: col.id,
      category: title,
      subcategory: 'General',
      src: `${baseFolder}/${col.folderName}/${fn}`
    }));

    const subFolderItems = [];
    subcollections.forEach((sub) => {
      (sub.files || []).forEach((fn, idx) => {
        subFolderItems.push({
          id: `${col.id}-${sub.id}-${idx}`,
          title: cleanFilenameLabel(fn),
          collectionId: col.id,
          category: title,
          subcategory: sub.title,
          src: `${baseFolder}/${col.folderName}/${sub.id}/${fn}`
        });
      });
    });

    const dataItems = portfolioItems.filter(
      (item) => item.collectionId === col.id || (item.category || '').toLowerCase() === title.toLowerCase()
    );

    const photos = [...folderItems, ...subFolderItems, ...dataItems];
    return {
      id: col.id,
      title,
      subtitle: col.subtitle || 'Open collection photos →',
      subcollections,
      photos,
      coverSrc: (photos[0] && photos[0].src) || ''
    };
  });
}

function renderHorizontalScrollRibbon() {
  const track = document.getElementById('horizontal-scroll-track');
  if (!track) return;

  const cfg = window.SCROLLER_FOLDER_CONFIG || { folder: 'assets/img/scroller', files: [] };
  const portfolioFallback = Array.isArray(window.PORTFOLIO_ITEMS) ? window.PORTFOLIO_ITEMS : [];

  let items = (cfg.files || []).map((fn, idx) => ({
    id: `scroller-f-${idx}`,
    title: cleanFilenameLabel(fn),
    src: `${cfg.folder}/${fn}`,
    fallback: (portfolioFallback[idx % Math.max(1, portfolioFallback.length)] || {}).src || ''
  }));

  if (!items.length && portfolioFallback.length) {
    items = portfolioFallback.map((p, idx) => ({
      id: p.id || `scroller-p-${idx}`,
      title: p.title || 'Studio Frame',
      src: p.src,
      fallback: p.src
    }));
  }

  StudioGalleryState.ribbonItems = items;
  track.dataset.loopReady = 'false';

  track.innerHTML = items
    .map(
      (item, idx) => `
      <div class="ribbon-frame shrink-0 w-[22rem] sm:w-[28rem] lg:w-[34rem] h-[308px] rounded-3xl overflow-hidden border border-[#DCE7E1] bg-white cursor-pointer flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1"
           onclick="openLightboxById('${item.id}')">
        <img src="${item.src}" alt="${item.title}"
             onerror="if(this.dataset.fb!=='1'&&'${item.fallback}'){this.dataset.fb='1';this.src='${item.fallback}';}"
             class="w-full h-[244px] object-cover" />
        <div class="px-5 py-3.5 bg-white text-forest flex items-center justify-between">
          <span class="font-display font-bold text-sm text-forest truncate">${item.title}</span>
        </div>
      </div>
    `
    )
    .join('');
}

function renderFeaturedAlbums() {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;

  const collections = getAllStudioCollections();
  scroller.innerHTML = collections
    .map(
      (col) => `
      <div onclick="openFeaturedAlbum('${col.id}')"
           class="snap-start shrink-0 w-72 sm:w-80 rounded-3xl overflow-hidden bg-sage border border-sage-border cursor-pointer group flex flex-col justify-between transition-all hover:shadow-md">
        <div class="h-52 w-full bg-sage-tint overflow-hidden flex items-center justify-center">
          ${
            col.coverSrc
              ? `<img src="${col.coverSrc}" alt="${col.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />`
              : `<span class="text-xs font-mono text-forest-muted">0 Photos</span>`
          }
        </div>
        <div class="p-5 bg-white border-t border-sage-border flex items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-base text-forest">${col.title}</h3>
            <p class="text-xs text-forest-muted mt-0.5">${col.photos.length} Photos</p>
          </div>
          <span class="text-xs font-bold text-forest-accent">View →</span>
        </div>
      </div>
    `
    )
    .join('');
}

function nudgeFeaturedSlider(dir) {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  scroller.scrollBy({ left: dir * 340, behavior: 'smooth' });
}

function openFeaturedAlbum(collectionId) {
  switchPage('work');
  StudioGalleryState.viewMode = 'collections';
  StudioGalleryState.selectedCollectionId = collectionId;
  StudioGalleryState.selectedSubcollection = 'All';
  renderWorkView();
}

function setWorkViewMode(mode) {
  StudioGalleryState.viewMode = mode;
  if (mode === 'photos') {
    StudioGalleryState.selectedCollectionId = null;
    StudioGalleryState.selectedSubcollection = 'All';
  }
  renderWorkView();
}

function backToAllCollections() {
  StudioGalleryState.selectedCollectionId = null;
  StudioGalleryState.selectedSubcollection = 'All';
  renderWorkView();
}

function selectCollection(collectionId) {
  StudioGalleryState.viewMode = 'collections';
  StudioGalleryState.selectedCollectionId = collectionId;
  StudioGalleryState.selectedSubcollection = 'All';
  renderWorkView();
}

function selectSubcollection(subTitle) {
  StudioGalleryState.selectedSubcollection = subTitle;
  renderWorkView();
}

function selectPhotoCategory(catTitle) {
  StudioGalleryState.selectedPhotoCategory = catTitle;
  renderWorkView();
}

function renderWorkView() {
  const colsBtn = document.getElementById('view-mode-collections-btn');
  const photosBtn = document.getElementById('view-mode-photos-btn');
  const backBar = document.getElementById('collection-back-bar');
  const breadcrumb = document.getElementById('collection-breadcrumb-path');
  const subTabs = document.getElementById('subcollection-tabs');
  const albumTabs = document.getElementById('album-tabs');
  const colsGrid = document.getElementById('collections-overview-grid');
  const masonry = document.getElementById('gallery-masonry');
  const titleEl = document.getElementById('active-album-title');
  const descEl = document.getElementById('active-album-desc');

  if (!colsGrid || !masonry) return;

  if (colsBtn && photosBtn) {
    const isCols = StudioGalleryState.viewMode === 'collections';
    colsBtn.className = isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
    photosBtn.className = !isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
  }

  const collections = getAllStudioCollections();
  const allPhotos = collections.flatMap((c) => c.photos);

  if (StudioGalleryState.viewMode === 'collections' && !StudioGalleryState.selectedCollectionId) {
    if (backBar) backBar.classList.add('hidden');
    if (subTabs) subTabs.classList.add('hidden');
    if (albumTabs) albumTabs.innerHTML = '';
    if (titleEl) titleEl.textContent = 'Collections';
    if (descEl) descEl.textContent = 'Select a collection to view its photos, or switch to the Photos tab to browse all photos directly.';

    colsGrid.classList.remove('hidden');
    masonry.innerHTML = '';

    colsGrid.innerHTML = collections
      .map(
        (col) => `
        <div onclick="selectCollection('${col.id}')"
             class="rounded-3xl overflow-hidden bg-white border border-sage-border shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between">
          <div class="h-60 w-full bg-sage-tint overflow-hidden flex items-center justify-center">
            ${
              col.coverSrc
                ? `<img src="${col.coverSrc}" alt="${col.title}" class="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />`
                : `<span class="text-xs font-mono text-forest-muted">0 Photos</span>`
            }
          </div>
          <div class="p-5 bg-white border-t border-sage-border flex items-center justify-between">
            <div>
              <h3 class="font-display font-bold text-lg text-forest">${col.title}</h3>
              <p class="text-xs text-forest-muted mt-0.5">${col.subtitle}</p>
            </div>
            <span class="px-3 py-1 rounded-full bg-sage-tint text-forest-accent text-xs font-bold">${col.photos.length}</span>
          </div>
        </div>
      `
      )
      .join('');
    return;
  }

  colsGrid.classList.add('hidden');

  if (StudioGalleryState.viewMode === 'collections' && StudioGalleryState.selectedCollectionId) {
    const col = collections.find((c) => c.id === StudioGalleryState.selectedCollectionId) || collections[0];
    if (backBar) {
      backBar.classList.remove('hidden');
      backBar.classList.add('flex');
    }
    if (breadcrumb) breadcrumb.textContent = `Collections / ${col.title}`;
    if (titleEl) titleEl.textContent = col.title;
    if (descEl) descEl.textContent = `Showing frames in ${col.title}.`;

    const subNames = ['All'];
    (col.subcollections || []).forEach((s) => {
      if (!subNames.includes(s.title)) subNames.push(s.title);
    });
    col.photos.forEach((p) => {
      if (p.subcategory && !subNames.includes(p.subcategory)) subNames.push(p.subcategory);
    });

    if (subTabs) {
      if (subNames.length > 1) {
        subTabs.classList.remove('hidden');
        subTabs.classList.add('flex');
        subTabs.innerHTML = subNames
          .map(
            (sub) => `
            <button type="button" onclick="selectSubcollection('${sub.replace(/'/g, "\'")}')"
              class="px-4 py-1.5 rounded-full text-xs font-display font-bold border transition-colors ${
                StudioGalleryState.selectedSubcollection === sub
                  ? 'bg-forest text-white border-forest'
                  : 'bg-white text-forest border-sage-border hover:bg-sage-tint'
              }">
              ${sub}
            </button>
          `
          )
          .join('');
      } else {
        subTabs.classList.add('hidden');
      }
    }
    if (albumTabs) albumTabs.innerHTML = '';

    const visible =
      StudioGalleryState.selectedSubcollection === 'All'
        ? col.photos
        : col.photos.filter((p) => p.subcategory === StudioGalleryState.selectedSubcollection);

    renderMasonryPhotos(visible);
    return;
  }

  // Photos Mode
  if (backBar) backBar.classList.add('hidden');
  if (subTabs) subTabs.classList.add('hidden');
  if (titleEl) titleEl.textContent = 'All Photos';
  if (descEl) descEl.textContent = 'Browse every photograph across all studio collections.';

  const categories = ['All', ...new Set(collections.map((c) => c.title))];
  if (albumTabs) {
    albumTabs.innerHTML = categories
      .map(
        (cat) => `
        <button type="button" onclick="selectPhotoCategory('${cat.replace(/'/g, "\'")}')"
          class="px-4 py-1.5 rounded-full text-xs font-display font-bold border transition-colors ${
            StudioGalleryState.selectedPhotoCategory === cat
              ? 'bg-forest text-white border-forest'
              : 'bg-white text-forest border-sage-border hover:bg-sage-tint'
          }">
          ${cat}
        </button>
      `
      )
      .join('');
  }

  const visible =
    StudioGalleryState.selectedPhotoCategory === 'All'
      ? allPhotos
      : allPhotos.filter((p) => p.category === StudioGalleryState.selectedPhotoCategory);

  renderMasonryPhotos(visible);
}

function renderMasonryPhotos(photos) {
  const masonry = document.getElementById('gallery-masonry');
  if (!masonry) return;

  StudioGalleryState.lightboxItems = photos;

  if (!photos.length) {
    masonry.innerHTML = `<p class="text-sm text-forest-muted">No photos in this selection yet.</p>`;
    return;
  }

  masonry.innerHTML = photos
    .map(
      (photo, idx) => `
      <div onclick="openLightboxAt(${idx})"
           class="masonry-item rounded-3xl overflow-hidden bg-white border border-sage-border shadow-2xs hover:shadow-md transition-all cursor-pointer">
        <img src="${photo.src}" alt="${photo.title}" class="w-full h-auto block" />
        <div class="px-4 py-3 bg-white border-t border-sage-border flex items-center justify-between gap-2">
          <span class="font-display font-bold text-xs sm:text-sm text-forest truncate">${photo.title}</span>
          <span class="text-[11px] font-medium text-forest-muted shrink-0">${photo.subcategory || photo.category || ''}</span>
        </div>
      </div>
    `
    )
    .join('');
}

function openLightboxById(id) {
  const ribbon = StudioGalleryState.ribbonItems || [];
  const idx = ribbon.findIndex((item) => item.id === id);
  if (idx >= 0) {
    StudioGalleryState.lightboxItems = ribbon;
    openLightboxAt(idx);
  }
}

function openLightboxAt(index) {
  const items = StudioGalleryState.lightboxItems || [];
  if (!items.length) return;
  StudioGalleryState.lightboxIndex = (index + items.length) % items.length;
  const item = items[StudioGalleryState.lightboxIndex];

  const modal = document.getElementById('lightbox-modal');
  const img = document.getElementById('lightbox-img');
  const title = document.getElementById('lightbox-title');
  const meta = document.getElementById('lightbox-meta');
  if (!modal || !img) return;

  img.src = item.src;
  if (title) title.textContent = item.title || 'Studio Frame';
  if (meta) meta.textContent = item.category ? `${item.category}${item.lens ? ' • ' + item.lens : ''}` : '';

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function navigateLightbox(step, event) {
  if (event) event.stopPropagation();
  openLightboxAt(StudioGalleryState.lightboxIndex + step);
}

function closeLightbox() {
  const modal = document.getElementById('lightbox-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function toggleStudioManager(open) {
  const modal = document.getElementById('studio-manager-modal');
  if (!modal) return;
  if (open) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}
