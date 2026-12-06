/* Gallery, Collections, Categories & Subcategories Engine */
const GalleryState = {
  viewMode: (window.KTAGGED_DEFAULTS && window.KTAGGED_DEFAULTS.viewMode) || 'collections',
  selectedCollectionId: null,
  selectedSubcategory: 'All',
  selectedCategory: 'All',
  selectedSubFilter: 'All',
  photos: (window.KTAGGED_DEFAULTS && window.KTAGGED_DEFAULTS.samplePhotos) ? [...window.KTAGGED_DEFAULTS.samplePhotos] : []
};

function cleanLabel(raw) {
  if (!raw) return '';
  let decoded = String(raw);
  try {
    decoded = decodeURIComponent(decoded);
  } catch (e) {
    decoded = decoded.replace(/%20/g, ' ');
  }
  return decoded
    .replace(/[-_]+/g, ' ')
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function handleImgError(imgEl, fallbackSrc) {
  if (!imgEl || imgEl.dataset.fallbackApplied) return;
  imgEl.dataset.fallbackApplied = '1';
  imgEl.src = fallbackSrc || 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=900&q=80';
}

function getManifestCollections() {
  const manifest = window.COLLECTIONS_MANIFEST || { collections: [] };
  const baseFolder = manifest.baseFolder || 'assets/img/collections';
  const fallbackMap = {
    portraits: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
    landscape: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=900&q=80',
    events: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80'
  };

  return (manifest.collections || []).map((col) => {
    const title = col.title || cleanLabel(col.folderName || col.id);
    const subs = (col.subcollections || []).map((sub) => ({
      id: sub.id || sub.folderName,
      title: sub.title || cleanLabel(sub.folderName || sub.id),
      files: sub.files || []
    }));

    const directItems = (col.files || []).map((fn, idx) => ({
      id: `${col.id}-f-${idx}`,
      title: cleanLabel(fn),
      collectionId: col.id,
      category: title,
      subcategory: 'General',
      src: `${baseFolder}/${col.folderName}/${fn}`,
      fallback: fallbackMap[col.id] || fallbackMap.landscape
    }));

    const subItems = [];
    subs.forEach((sub) => {
      (sub.files || []).forEach((fn, idx) => {
        subItems.push({
          id: `${col.id}-${sub.id}-${idx}`,
          title: cleanLabel(fn),
          collectionId: col.id,
          category: title,
          subcategory: sub.title,
          src: `${baseFolder}/${col.folderName}/${sub.id}/${fn}`,
          fallback: fallbackMap[col.id] || fallbackMap.landscape
        });
      });
    });

    const sampleMatching = GalleryState.photos.filter(
      (p) => p.collectionId === col.id || p.category.toLowerCase() === title.toLowerCase()
    );

    const allColPhotos = [...directItems, ...subItems, ...sampleMatching];
    const coverSrc =
      (allColPhotos[0] && allColPhotos[0].src) ||
      fallbackMap[col.id] ||
      fallbackMap.landscape;

    return {
      id: col.id,
      title,
      subtitle: col.subtitle || 'Explore collection & subcategories →',
      subcollections: subs,
      photos: allColPhotos,
      coverSrc,
      fallback: fallbackMap[col.id] || fallbackMap.landscape
    };
  });
}

function getAllPhotos() {
  const cols = getManifestCollections();
  const fromCols = cols.flatMap((c) => c.photos);
  const extraSamples = GalleryState.photos.filter(
    (sp) => !fromCols.some((fc) => fc.id === sp.id || fc.src === sp.src)
  );
  return [...fromCols, ...extraSamples];
}

function setGalleryViewMode(mode) {
  GalleryState.viewMode = mode;
  if (mode === 'photos') {
    GalleryState.selectedCollectionId = null;
    GalleryState.selectedSubcategory = 'All';
  }
  renderGallerySection();
}

function openCollection(collectionId) {
  GalleryState.viewMode = 'collections';
  GalleryState.selectedCollectionId = collectionId;
  GalleryState.selectedSubcategory = 'All';
  renderGallerySection();
}

function backToAllCollections() {
  GalleryState.selectedCollectionId = null;
  GalleryState.selectedSubcategory = 'All';
  renderGallerySection();
}

function selectCollectionSubcategory(subName) {
  GalleryState.selectedSubcategory = subName;
  renderGallerySection();
}

function selectPhotosCategory(catName) {
  GalleryState.selectedCategory = catName;
  GalleryState.selectedSubFilter = 'All';
  renderGallerySection();
}

function selectPhotosSubFilter(subName) {
  GalleryState.selectedSubFilter = subName;
  renderGallerySection();
}

function renderFeaturedScroller() {
  const track = document.getElementById('featured-scroller-track');
  if (!track) return;
  const scrollerCfg = window.SCROLLER_FOLDER_CONFIG || { folder: 'assets/img/scroller', files: [] };
  const items = (scrollerCfg.files || []).map((fn, idx) => ({
    title: cleanLabel(fn),
    tag: 'FEATURED CATEGORY',
    src: `${scrollerCfg.folder}/${fn}`,
    fallback: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80'
  }));

  const loopItems = [...items, ...items];
  track.innerHTML = loopItems
    .map(
      (item, i) => `
      <div class="w-72 sm:w-80 shrink-0 rounded-2xl overflow-hidden bg-white border border-black/10 shadow-sm mr-4" key="${i}">
        <div class="h-48 w-full overflow-hidden bg-[#e8efeb]">
          <img src="${item.src}" alt="${item.title}" class="w-full h-full object-cover" onerror="handleImgError(this, '${item.fallback}')" />
        </div>
        <div class="compact-caption-bar">
          <div class="text-[10px] font-semibold tracking-wider uppercase text-[#4d6156]">${item.tag}</div>
          <div class="text-sm font-bold text-[#132a1e] truncate">${item.title}</div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderGallerySection() {
  const colsBtn = document.getElementById('tab-collections');
  const photosBtn = document.getElementById('tab-photos');
  const filterContainer = document.getElementById('gallery-filters');
  const gridContainer = document.getElementById('gallery-grid');
  if (!filterContainer || !gridContainer) return;

  if (colsBtn && photosBtn) {
    colsBtn.className =
      GalleryState.viewMode === 'collections'
        ? 'px-4 py-1.5 rounded-full text-sm font-semibold bg-[#132a1e] text-white transition'
        : 'px-4 py-1.5 rounded-full text-sm font-medium text-[#132a1e] hover:bg-black/5 transition';
    photosBtn.className =
      GalleryState.viewMode === 'photos'
        ? 'px-4 py-1.5 rounded-full text-sm font-semibold bg-[#132a1e] text-white transition'
        : 'px-4 py-1.5 rounded-full text-sm font-medium text-[#132a1e] hover:bg-black/5 transition';
  }

  const collections = getManifestCollections();
  const allPhotos = getAllPhotos();

  if (GalleryState.viewMode === 'collections') {
    if (!GalleryState.selectedCollectionId) {
      filterContainer.innerHTML = `
        <div class="text-xs font-medium text-[#52635a]">
          Select a collection to browse all photos and filter by subcategory.
        </div>
      `;

      gridContainer.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
      gridContainer.innerHTML = collections
        .map(
          (col) => `
          <div onclick="openCollection('${col.id}')" class="group cursor-pointer rounded-2xl overflow-hidden bg-white border border-black/10 shadow-sm hover:shadow-md transition flex flex-col">
            <div class="h-56 w-full overflow-hidden bg-[#e8efeb]">
              <img src="${col.coverSrc}" alt="${col.title}" class="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300" onerror="handleImgError(this, '${col.fallback}')" />
            </div>
            <div class="compact-caption-bar flex items-center justify-between gap-2">
              <div>
                <div class="text-base font-bold text-[#132a1e]">${col.title}</div>
                <div class="text-xs text-[#52635a]">${col.subtitle}</div>
              </div>
              <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#eef3f0] text-[#132a1e]">${col.photos.length}</span>
            </div>
          </div>
        `
        )
        .join('');
    } else {
      const col = collections.find((c) => c.id === GalleryState.selectedCollectionId) || collections[0];
      const subNames = ['All'];
      (col.subcollections || []).forEach((s) => {
        if (!subNames.includes(s.title)) subNames.push(s.title);
      });
      col.photos.forEach((p) => {
        if (p.subcategory && !subNames.includes(p.subcategory)) {
          subNames.push(p.subcategory);
        }
      });

      const filteredColPhotos =
        GalleryState.selectedSubcategory === 'All'
          ? col.photos
          : col.photos.filter((p) => p.subcategory === GalleryState.selectedSubcategory);

      filterContainer.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
          <button onclick="backToAllCollections()" class="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-black/15 bg-white hover:bg-black/5 text-[#132a1e]">
            ← All Collections
          </button>
          <div class="text-sm font-bold text-[#132a1e]">${col.title}</div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-[#52635a] mr-1">Subcategories:</span>
          ${subNames
            .map(
              (sub) => `
              <button onclick="selectCollectionSubcategory('${sub.replace(/'/g, "\'")}')" class="filter-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-black/15 bg-white text-[#132a1e] ${GalleryState.selectedSubcategory === sub ? 'active' : ''}">
                ${sub}
              </button>
            `
            )
            .join('')}
        </div>
      `;

      gridContainer.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
      gridContainer.innerHTML = filteredColPhotos
        .map(
          (photo) => `
          <div onclick="openLightbox('${photo.src.replace(/'/g, "\'")}', '${photo.title.replace(/'/g, "\'")}')" class="group cursor-pointer rounded-2xl overflow-hidden bg-white border border-black/10 shadow-sm hover:shadow-md transition">
            <div class="h-56 w-full overflow-hidden bg-[#e8efeb]">
              <img src="${photo.src}" alt="${photo.title}" class="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300" onerror="handleImgError(this, '${photo.fallback || ''}')" />
            </div>
            <div class="compact-caption-bar flex items-center justify-between gap-2">
              <div class="text-sm font-semibold text-[#132a1e] truncate">${photo.title}</div>
              <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#eef3f0] text-[#52635a] shrink-0">${photo.subcategory || col.title}</span>
            </div>
          </div>
        `
        )
        .join('');
    }
  } else {
    // Photos view: filter across categories and subcategories without collection-specific lock
    const categories = ['All', ...new Set(allPhotos.map((p) => p.category).filter(Boolean))];
    const basePool =
      GalleryState.selectedCategory === 'All'
        ? allPhotos
        : allPhotos.filter((p) => p.category === GalleryState.selectedCategory);
    const subcategories = ['All', ...new Set(basePool.map((p) => p.subcategory).filter(Boolean))];

    const visiblePhotos = basePool.filter((p) =>
      GalleryState.selectedSubFilter === 'All' ? true : p.subcategory === GalleryState.selectedSubFilter
    );

    filterContainer.innerHTML = `
      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-[#52635a] mr-1">Categories:</span>
          ${categories
            .map(
              (cat) => `
              <button onclick="selectPhotosCategory('${cat.replace(/'/g, "\'")}')" class="filter-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-black/15 bg-white text-[#132a1e] ${GalleryState.selectedCategory === cat ? 'active' : ''}">
                ${cat}
              </button>
            `
            )
            .join('')}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-[#52635a] mr-1">Subcategories:</span>
          ${subcategories
            .map(
              (sub) => `
              <button onclick="selectPhotosSubFilter('${sub.replace(/'/g, "\'")}')" class="filter-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-black/15 bg-white text-[#132a1e] ${GalleryState.selectedSubFilter === sub ? 'active' : ''}">
                ${sub}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    gridContainer.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
    gridContainer.innerHTML = visiblePhotos
      .map(
        (photo) => `
        <div onclick="openLightbox('${photo.src.replace(/'/g, "\'")}', '${photo.title.replace(/'/g, "\'")}')" class="group cursor-pointer rounded-2xl overflow-hidden bg-white border border-black/10 shadow-sm hover:shadow-md transition">
          <div class="h-56 w-full overflow-hidden bg-[#e8efeb]">
            <img src="${photo.src}" alt="${photo.title}" class="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300" onerror="handleImgError(this, '${photo.fallback || ''}')" />
          </div>
          <div class="compact-caption-bar flex items-center justify-between gap-2">
            <div class="text-sm font-semibold text-[#132a1e] truncate">${photo.title}</div>
            <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#eef3f0] text-[#52635a] shrink-0">${photo.subcategory || photo.category || 'Photo'}</span>
          </div>
        </div>
      `
      )
      .join('');
  }
}

function openLightbox(src, title) {
  const modal = document.getElementById('lightbox-modal');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-caption');
  if (!modal || !img) return;
  img.src = src;
  img.alt = title || 'Photo';
  if (cap) cap.textContent = title || '';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeLightbox() {
  const modal = document.getElementById('lightbox-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}
