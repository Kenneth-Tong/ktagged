const STORAGE_KEYS = {
  collections: 'ktagged_dynamic_collections_v1',
  photos: 'ktagged_dynamic_photos_v1',
  hero: 'ktagged_dynamic_hero_v1'
};

const STUDIO_STATE = {
  collections: [],
  photos: [],
  heroIds: [],
  inquiries: [],
  workViewMode: 'collections',
  filter: 'all',
  visible: [],
  manualSliderOffset: 0
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const slugifyCategory = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `collection-${Date.now()}`;

const RIBBON_FRAME_LABELS = [
  'Portrait Frame 01',
  'Graduation Frame 02',
  'Editorial Frame 03',
  'Athletics Frame 04',
  'City Frame 05',
  'Studio Frame 06',
  'Campus Frame 07',
  'Event Frame 08',
  'Scenic Frame 09',
  'Archive Frame 10'
];


STUDIO_STATE.scrollerFolderPhotos = [];
STUDIO_STATE.scrollerSourceFilter = 'folder'; // 'all' = scroller folder + studio photos, 'folder' = only assets/img/scroller/, or a specific collection id

function formatTitleFromFilename(filename) {
  const clean = String(filename || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  return clean
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .trim() || 'Scroller Photo';
}

async function discoverScrollerFolderPhotos() {
  const folder = (window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.folder) || 'assets/img/scroller';
  const manifestFiles = Array.isArray(window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.files)
    ? window.SCROLLER_FOLDER_CONFIG.files
    : [];

  const discovered = [];
  const seenSrc = new Set();

  const addFile = (rawName) => {
    if (!rawName) return;
    const trimmed = String(rawName).trim();
    if (!/\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(trimmed)) return;
    const src = trimmed.startsWith('http') || trimmed.startsWith('/') || trimmed.startsWith('assets/')
      ? trimmed
      : `${folder.replace(/\/+$/, '')}/${trimmed.replace(/^\/+/, '')}`;
    if (seenSrc.has(src)) return;
    seenSrc.add(src);
    discovered.push({
      id: `scroller-file-${btoa(unescape(encodeURIComponent(src))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`,
      title: formatTitleFromFilename(src),
      category: 'scroller-folder',
      categoryLabel: 'Scroller Folder',
      src,
      featured: true,
      fromScrollerFolder: true,
      order: discovered.length
    });
  };

  // First include any filenames explicitly listed in assets/js/scroller-manifest.js
  manifestFiles.forEach(addFile);

  // Also attempt live directory listing when served over http/https (e.g., local server or certain hosts)
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    try {
      const res = await fetch(`${folder.replace(/\/+$/, '')}/`, { cache: 'no-store' });
      if (res.ok) {
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('a').forEach((a) => {
          const href = a.getAttribute('href') || '';
          if (href && !href.startsWith('?') && !href.startsWith('#') && !href.endsWith('/')) {
            addFile(href);
          }
        });
      }
    } catch (e) {}
  }

  STUDIO_STATE.scrollerFolderPhotos = discovered;
  renderRibbon();
  populateStudioManager();
}

function loadStudioData() {
  const defaultCols = Array.isArray(window.DEFAULT_STUDIO_COLLECTIONS)
    ? window.DEFAULT_STUDIO_COLLECTIONS.map((c, idx) => ({
        id: c.id,
        title: c.title,
        subtitle: c.subtitle || 'Open full gallery →',
        slotLabel: c.slotLabel || `Empty Photo Slot — ${c.id}`,
        featured: c.featured !== false,
        order: typeof c.order === 'number' ? c.order : idx
      }))
    : [];

  const defaultPhotos = Array.isArray(window.PORTFOLIO_ITEMS)
    ? window.PORTFOLIO_ITEMS.map((p, idx) => ({
        ...p,
        featured: p.featured !== false,
        order: typeof p.order === 'number' ? p.order : idx
      }))
    : [];

  try {
    const savedCols = JSON.parse(localStorage.getItem(STORAGE_KEYS.collections) || 'null');
    if (Array.isArray(savedCols) && savedCols.length) {
      STUDIO_STATE.collections = savedCols
        .map((c, idx) => ({
          id: c.id || slugifyCategory(c.title),
          title: c.title || c.id,
          subtitle: c.subtitle || 'Open full gallery →',
          slotLabel: c.slotLabel || `Empty Photo Slot — ${c.id || slugifyCategory(c.title)}`,
          featured: c.featured !== false,
          order: typeof c.order === 'number' ? c.order : idx
        }))
        .sort((a, b) => a.order - b.order);
    } else {
      STUDIO_STATE.collections = defaultCols.sort((a, b) => a.order - b.order);
    }
  } catch (e) {
    STUDIO_STATE.collections = defaultCols;
  }

  try {
    const savedPhotos = JSON.parse(localStorage.getItem(STORAGE_KEYS.photos) || 'null');
    if (Array.isArray(savedPhotos)) {
      STUDIO_STATE.photos = savedPhotos
        .map((p, idx) => ({
          id: p.id || `photo-${idx}-${Date.now()}`,
          title: p.title || `Untitled Frame ${idx + 1}`,
          category: p.category || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'portraits-graduation',
          categoryLabel: p.categoryLabel || '',
          src: p.src || '',
          featured: p.featured !== false,
          order: typeof p.order === 'number' ? p.order : idx
        }))
        .sort((a, b) => a.order - b.order);
    } else {
      STUDIO_STATE.photos = defaultPhotos.sort((a, b) => a.order - b.order);
    }
  } catch (e) {
    STUDIO_STATE.photos = defaultPhotos;
  }

  try {
    const savedHero = JSON.parse(localStorage.getItem(STORAGE_KEYS.hero) || 'null');
    STUDIO_STATE.heroIds = Array.isArray(savedHero) ? savedHero : [];
  } catch (e) {
    STUDIO_STATE.heroIds = [];
  }

  normalizeOrders();
}

function normalizeOrders() {
  STUDIO_STATE.collections
    .sort((a, b) => a.order - b.order)
    .forEach((c, i) => {
      c.order = i;
    });
  STUDIO_STATE.photos
    .sort((a, b) => a.order - b.order)
    .forEach((p, i) => {
      p.order = i;
    });
}

function saveStudioData(rerender = true) {
  normalizeOrders();
  try {
    localStorage.setItem(STORAGE_KEYS.collections, JSON.stringify(STUDIO_STATE.collections));
  } catch (e) {}
  try {
    localStorage.setItem(STORAGE_KEYS.photos, JSON.stringify(STUDIO_STATE.photos));
  } catch (e) {
    alert('Storage limit reached for local browser preview. Try using image URLs/paths or fewer large files.');
  }
  try {
    localStorage.setItem(STORAGE_KEYS.hero, JSON.stringify(STUDIO_STATE.heroIds));
  } catch (e) {}

  window.PORTFOLIO_ITEMS = getPhotos();
  if (rerender) {
    renderAllDynamicViews();
  }
}

function getCollections() {
  return [...STUDIO_STATE.collections].sort((a, b) => a.order - b.order);
}

function getFeaturedCollections() {
  return getCollections().filter((c) => c.featured !== false);
}

function getPhotos() {
  return [...STUDIO_STATE.photos].sort((a, b) => a.order - b.order);
}

function getCollectionLabel(categoryId) {
  const found = STUDIO_STATE.collections.find((c) => c.id === categoryId);
  return found ? found.title : categoryId;
}

function getCategories() {
  const seen = new Map();
  getCollections().forEach((c) => seen.set(c.id, c.title));
  getPhotos().forEach((p) => {
    if (!seen.has(p.category)) {
      seen.set(p.category, p.categoryLabel || p.category);
    }
  });
  return [...seen].map(([id, label]) => ({ id, label }));
}

function renderHeroSlots() {
  const featuredFolder = Array.isArray(STUDIO_STATE.featuredFolderPhotos) ? STUDIO_STATE.featuredFolderPhotos : [];
  const photos = getPhotos();
  const pool = featuredFolder.length ? featuredFolder : photos;

  const slot1El = document.querySelector('[data-hero-slot="hero-1"]');
  const slot2El = document.querySelector('[data-hero-slot="hero-2"]');
  if (!slot1El || !slot2El) return;

  const chosen1 =
    (STUDIO_STATE.heroIds[0] && pool.find((p) => p.id === STUDIO_STATE.heroIds[0])) ||
    pool.find((p) => p.featured !== false) ||
    pool[0] ||
    null;

  const chosen2 =
    (STUDIO_STATE.heroIds[1] && pool.find((p) => p.id === STUDIO_STATE.heroIds[1])) ||
    pool.filter((p) => !chosen1 || p.id !== chosen1.id).find((p) => p.featured !== false) ||
    pool.filter((p) => !chosen1 || p.id !== chosen1.id)[0] ||
    null;

  const applySlot = (el, photo, badgeText, defaultCaption) => {
    const existingImg = el.querySelector('img.hero-dynamic-img');
    if (existingImg) existingImg.remove();
    const captionTitle = el.querySelector('.hero-caption-title');
    const captionTag = el.querySelector('.hero-caption-tag');

    if (photo && photo.src) {
      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = photo.title || badgeText;
      img.className = 'hero-dynamic-img absolute inset-0 w-full h-full object-cover z-0';
      el.insertBefore(img, el.firstChild);
      if (captionTag) captionTag.textContent = photo.fromFeaturedFolder ? 'Featured Folder' : getCollectionLabel(photo.category);
      if (captionTitle) captionTitle.textContent = photo.title || defaultCaption;
    } else {
      if (captionTag) captionTag.textContent = 'Photo Slot Ready';
      if (captionTitle) captionTitle.textContent = defaultCaption;
    }
  };

  applySlot(slot1El, chosen1, 'Hero Slot 01', 'Add images to assets/img/featured/ to feature on home page');
  applySlot(slot2El, chosen2, 'Hero Slot 02', 'Add a second image to assets/img/featured/');
}

function renderTabs() {
  const el = document.getElementById('album-tabs');
  if (!el) return;
  const photos = getPhotos();
  const tab = (id, label, count) => {
    const on = STUDIO_STATE.filter === id;
    return `<button onclick="filterAlbum('${esc(id)}')" class="album-tab px-5 py-2.5 rounded-full text-xs sm:text-sm font-display ${
      on
        ? 'font-bold bg-[#18241E] text-white shadow-xs'
        : 'font-medium bg-[#F5F8F6] text-[#55655C] hover:text-[#18241E] border border-[#DCE7E1]'
    } transition-all">${esc(label)} (${count})</button>`;
  };
  el.innerHTML =
    tab('all', 'All Work', photos.length) +
    getCategories()
      .map((c) => tab(c.id, c.label, photos.filter((p) => p.category === c.id).length))
      .join('');
}

function setWorkViewMode(mode) {
  STUDIO_STATE.workViewMode = mode === 'photos' ? 'photos' : 'collections';
  if (STUDIO_STATE.workViewMode === 'collections') {
    STUDIO_STATE.filter = 'all';
    const title = document.getElementById('active-album-title');
    if (title) title.textContent = 'Collections';
  } else {
    const cat = getCategories().find((c) => c.id === STUDIO_STATE.filter);
    const title = document.getElementById('active-album-title');
    if (title) title.textContent = cat ? cat.label : 'All Photos';
  }
  renderGallery();
}

function openCollectionPhotos(categoryId) {
  STUDIO_STATE.workViewMode = 'photos';
  STUDIO_STATE.filter = categoryId || 'all';
  const cat = getCategories().find((c) => c.id === STUDIO_STATE.filter);
  const title = document.getElementById('active-album-title');
  if (title) title.textContent = cat ? cat.label : 'All Photos';
  renderGallery();
}

function renderCollectionsOverviewGrid() {
  const grid = document.getElementById('collections-overview-grid');
  if (!grid) return;

  if (STUDIO_STATE.workViewMode !== 'collections') {
    grid.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  grid.classList.remove('hidden');
  const cols = getCollections();
  const photos = getPhotos();

  grid.innerHTML = cols
    .map((col, idx) => {
      const matching = photos.filter((p) => p.category === col.id);
      const cover = matching.find((p) => p.featured !== false) || matching[0];
      return `
        <article onclick="openCollectionPhotos('${esc(col.id)}')"
          class="group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div class="relative h-52 w-full bg-[#F5F8F6] border-b border-[#DCE7E1] p-4 flex flex-col justify-between overflow-hidden">
            ${
              cover && cover.src
                ? `<img src="${esc(cover.src)}" alt="${esc(col.title)}" loading="lazy" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />`
                : `<div class="absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
                     <span class="px-2.5 py-1 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-mono font-bold text-[#2D6A4F] uppercase">Collection 0${idx + 1}</span>
                     <span class="text-[11px] font-mono text-[#55655C] mt-2">assets/img/collections/${esc(col.id)}/</span>
                   </div>`
            }
            <span class="relative z-10 self-start px-3 py-1 rounded-full bg-white/95 text-[#18241E] border border-[#DCE7E1] text-[11px] font-semibold">
              ${matching.length} ${matching.length === 1 ? 'Photo' : 'Photos'}
            </span>
          </div>
          <div class="p-5 flex items-center justify-between gap-3 bg-white">
            <div class="min-w-0">
              <h3 class="font-display font-bold text-lg text-[#18241E] group-hover:text-[#2D6A4F] transition-colors truncate">${esc(col.title)}</h3>
              <p class="text-xs text-[#55655C] mt-1">View collection photos →</p>
            </div>
            <span class="text-[#55655C] group-hover:text-[#2D6A4F] font-bold text-base">↗</span>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderGallery() {
  const colsBtn = document.getElementById('view-mode-collections-btn');
  const photosBtn = document.getElementById('view-mode-photos-btn');
  if (colsBtn && photosBtn) {
    const isCols = STUDIO_STATE.workViewMode === 'collections';
    colsBtn.className = isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
    photosBtn.className = !isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
  }

  renderCollectionsOverviewGrid();

  const grid = document.getElementById('gallery-masonry');
  if (!grid) return;

  if (STUDIO_STATE.workViewMode === 'collections') {
    grid.classList.add('hidden');
    grid.innerHTML = '';
    STUDIO_STATE.visible = [];
    renderTabs();
    return;
  }

  grid.classList.remove('hidden');
  const photos = getPhotos();
  STUDIO_STATE.visible =
    STUDIO_STATE.filter === 'all' ? photos : photos.filter((p) => p.category === STUDIO_STATE.filter);

  if (!STUDIO_STATE.visible.length) {
    const activeLabel = STUDIO_STATE.filter === 'all' ? 'All Photos' : getCollectionLabel(STUDIO_STATE.filter);
    grid.innerHTML = `<p class="text-[#55655C] text-sm py-12">No photos in ${esc(activeLabel)} yet — add photos in Manage Studio or place images in assets/img/collections/${esc(STUDIO_STATE.filter === 'all' ? 'landscape' : STUDIO_STATE.filter)}/.</p>`;
  } else {
    grid.innerHTML = STUDIO_STATE.visible
      .map(
        (p, i) => `
      <figure class="masonry-item group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1]" onclick="openLightbox(${i})">
        <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" class="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.03]" />
        <figcaption class="p-4">
          <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">${esc(p.categoryLabel || getCollectionLabel(p.category))}</span>
          <p class="font-display font-bold text-sm text-[#18241E] mt-0.5">${esc(p.title)}</p>
        </figcaption>
      </figure>`
      )
      .join('');
  }
  renderTabs();
}

function filterAlbum(id) {
  STUDIO_STATE.workViewMode = 'photos';
  STUDIO_STATE.filter = id;
  const cat = getCategories().find((c) => c.id === id);
  const title = document.getElementById('active-album-title');
  if (title) title.textContent = cat ? cat.label : 'All Photos';
  renderGallery();
}

function nudgeFeaturedSlider(dir) {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const step = 314;
  scroller.scrollBy({ left: dir * step, behavior: 'smooth' });
}

function openFeaturedAlbum(categoryId) {
  switchPage('work');
  setTimeout(() => {
    openCollectionPhotos(categoryId);
  }, 60);
}

function renderFeaturedAlbums() {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const photos = getPhotos();
  const featuredCols = getFeaturedCollections();

  if (!featuredCols.length) {
    scroller.innerHTML =
      '<p class="text-sm text-[#55655C] py-6">No featured collections active. Open Manage Studio to feature or add a collection.</p>';
    return;
  }

  scroller.innerHTML = featuredCols.map((card, idx) => {
    const matching = photos.filter((p) => p.category === card.id);
    const countLabel = `Album 0${idx + 1} • ${matching.length} ${matching.length === 1 ? 'Photo' : 'Photos'}`;
    const coverPhoto = matching.find((p) => p.featured !== false) || matching[0];
    const slotText = card.slotLabel || `Empty Photo Slot — ${card.id}`;

    return `
      <article onclick="openFeaturedAlbum('${esc(card.id)}')"
        class="collection-card snap-start shrink-0 w-72 sm:w-80 lg:w-[290px] h-[356px] group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
        <div class="relative h-56 w-full shrink-0 bg-[#F5F8F6] border-b border-[#DCE7E1] flex flex-col justify-between p-4 overflow-hidden">
          ${
            coverPhoto && coverPhoto.src
              ? `<img src="${esc(coverPhoto.src)}" alt="${esc(card.title)}" loading="lazy" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />`
              : `<div class="absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
                   <span class="px-2.5 py-1 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-mono font-bold text-[#2D6A4F] uppercase">Frame Slot 0${idx + 1}</span>
                   <span class="text-[11px] font-mono text-[#55655C] mt-2 line-clamp-1">${esc(slotText)}</span>
                 </div>`
          }
          <span class="relative z-10 self-start px-3 py-1 rounded-full bg-white/95 text-[#18241E] border border-[#DCE7E1] text-[11px] font-semibold tracking-wide">
            ${esc(countLabel)}
          </span>
        </div>
        <div class="p-5 h-[132px] bg-white flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h3 class="font-display font-bold text-base text-[#18241E] group-hover:text-[#2D6A4F] transition-colors truncate">
              ${esc(card.title)}
            </h3>
            <p class="text-xs text-[#55655C] mt-1">${esc(card.subtitle || 'Open full gallery →')}</p>
          </div>
          <span class="shrink-0 text-[#55655C] group-hover:text-[#2D6A4F] font-bold text-base leading-none transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            ↗
          </span>
        </div>
      </article>
    `;
  }).join('');
}

function getScrollerSourcePhotos() {
  const folderPhotos = Array.isArray(STUDIO_STATE.scrollerFolderPhotos) ? STUDIO_STATE.scrollerFolderPhotos : [];
  const studioPhotos = getPhotos();
  const srcFilter = STUDIO_STATE.scrollerSourceFilter || 'folder';

  if (srcFilter === 'folder') {
    return folderPhotos;
  }
  if (srcFilter === 'all') {
    return [...folderPhotos, ...studioPhotos];
  }
  return studioPhotos.filter((p) => p.category === srcFilter);
}

function renderRibbon() {
  const track = document.getElementById('horizontal-scroll-track');
  if (!track) return;
  const photos = getScrollerSourcePhotos();

  if (!photos.length) {
    const slots = RIBBON_FRAME_LABELS.map((label, idx) => {
      const n = idx + 1;
      const numStr = n < 10 ? `0${n}` : `${n}`;
      return `
        <div class="ribbon-frame shrink-0 w-[22rem] sm:w-[28rem] lg:w-[34rem] h-[380px] rounded-3xl overflow-hidden border border-[#DCE7E1] bg-white flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
          <div class="h-64 w-full shrink-0 bg-[#F5F8F6] border-b border-[#DCE7E1] flex flex-col items-center justify-center p-4 text-center">
            <span class="px-2.5 py-0.5 rounded-full bg-white text-[#18241E] text-[10px] font-mono font-bold border border-[#DCE7E1]">Frame ${numStr}</span>
            <span class="text-[11px] text-[#55655C] mt-2">${esc(label)}</span>
          </div>
          <div class="p-4 h-[116px] bg-white flex flex-col justify-center">
            <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">Frame ${numStr} • assets/img/scroller/</span>
            <p class="font-display font-bold text-sm text-[#18241E] mt-0.5 truncate">${esc(label)}</p>
          </div>
        </div>
      `;
    }).join('');

    track.innerHTML = `${slots}${slots}`;
    return;
  }

  const featuredPhotos = photos.filter((p) => p.featured !== false);
  const nonFeatured = photos.filter((p) => p.featured === false);
  const orderedPhotos = [...featuredPhotos, ...nonFeatured];

  // Dynamically size one full cycle based on uploaded photo count (ensure at least 6 wide cards per half for seamless wrap)
  const minCardsPerHalf = 6;
  const repeatsPerHalf = Math.max(1, Math.ceil(minCardsPerHalf / Math.max(1, orderedPhotos.length)));
  const halfCyclePhotos = [];
  for (let r = 0; r < repeatsPerHalf; r++) {
    for (let i = 0; i < orderedPhotos.length; i++) {
      halfCyclePhotos.push(orderedPhotos[i]);
    }
  }

  const singleCycleHtml = halfCyclePhotos.map((p, idx) => {
    const numStr = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
    const colName = p.categoryLabel || getCollectionLabel(p.category);
    return `
      <div class="ribbon-frame shrink-0 w-[22rem] sm:w-[28rem] lg:w-[34rem] h-[380px] rounded-3xl overflow-hidden border border-[#DCE7E1] bg-white cursor-pointer flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1" onclick="openLightboxById('${esc(p.id)}')">
        <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" class="w-full h-64 shrink-0 object-cover border-b border-[#DCE7E1]" />
        <div class="p-4 h-[116px] bg-white flex flex-col justify-center">
          <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">Frame ${numStr} • ${esc(colName)}</span>
          <p class="font-display font-bold text-sm text-[#18241E] mt-0.5 truncate">${esc(p.title)}</p>
        </div>
      </div>
    `;
  }).join('');

  track.innerHTML = `${singleCycleHtml}${singleCycleHtml}`;
}

function renderAllDynamicViews() {
  renderHeroSlots();
  renderRibbon();
  renderFeaturedAlbums();
  renderGallery();
  populateStudioManager();
}

/* Studio Manager: Dynamic Collections, Photos, Order & Featured Controls */
function toggleStudioManager(show) {
  const modal = document.getElementById('studio-manager-modal');
  if (!modal) return;
  if (show) {
    populateStudioManager();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}


function setScrollerSourceFilter(val) {
  STUDIO_STATE.scrollerSourceFilter = val || 'all';
  renderRibbon();
  populateStudioManager();
}


function getCollectionFolderPath(categoryId) {
  const cleanId = slugifyCategory(categoryId || 'portraits-graduation');
  return `assets/img/collections/${cleanId}/`;
}

function syncCollectionFolderHint() {
  const colEl = document.getElementById('mgr-photo-collection');
  const pathEl = document.getElementById('mgr-collection-folder-path');
  const colId = (colEl && colEl.value) || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'portraits-graduation';
  if (pathEl) {
    pathEl.textContent = getCollectionFolderPath(colId);
  }
}

function useCollectionFolderPath() {
  const colEl = document.getElementById('mgr-photo-collection');
  const urlEl = document.getElementById('mgr-photo-url');
  const titleEl = document.getElementById('mgr-photo-title');
  const colId = (colEl && colEl.value) || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'portraits-graduation';
  const baseFolder = getCollectionFolderPath(colId);
  const rawSlug = slugifyCategory((titleEl && titleEl.value) || 'photo-01');
  if (urlEl) {
    urlEl.value = `${baseFolder}${rawSlug}.jpg`;
    urlEl.focus();
  }
}


const KNOWN_COLLECTION_FOLDERS = [
  { id: 'portraits-graduation', title: 'Campus & Graduation', files: [] },
  { id: 'headshots-editorial', title: 'Studio & Executive Headshots', files: [] },
  { id: 'events-athletics', title: 'Events & Athletics', files: [] },
  { id: 'city-scenic-editorial', title: 'City & Scenic Editorial', files: [] },
  { id: 'landscape', title: 'Landscapes', files: [] }
];

function humanizeFolderTitle(folderSlug) {
  const clean = String(folderSlug || '').trim().toLowerCase();
  if (clean === 'landscape' || clean === 'landscapes') return 'Landscape';
  return clean
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .trim() || 'New Collection';
}

function ensureCollectionForFolder(folderSlug, customTitle) {
  const id = slugifyCategory(folderSlug);
  let col = STUDIO_STATE.collections.find((c) => c.id === id);
  if (!col) {
    col = {
      id,
      title: customTitle || humanizeFolderTitle(id),
      subtitle: 'Open collection photos →',
      slotLabel: `Empty Photo Slot — ${id}`,
      featured: true,
      order: STUDIO_STATE.collections.length
    };
    STUDIO_STATE.collections.push(col);
  } else if (id === 'landscape' && col.title === 'Landscapes') {
    col.title = 'Landscape';
  }
  return col;
}

function addFolderPhotoIfMissing(col, src, title) {
  if (!src) return;
  const exists = STUDIO_STATE.photos.some((p) => p.category === col.id && p.src === src);
  if (exists) return;
  STUDIO_STATE.photos.push({
    id: `photo-${col.id}-${btoa(unescape(encodeURIComponent(src))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}-${STUDIO_STATE.photos.length}`,
    title: title || formatTitleFromFilename(src),
    category: col.id,
    categoryLabel: col.title,
    src,
    featured: true,
    order: STUDIO_STATE.photos.length
  });
}

async function syncCollectionsFromManifestAndFolders(showAlert = false) {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const baseFolder = (manifest.baseFolder || 'assets/img/collections').replace(/\/+$/, '');
  const manifestCols = Array.isArray(manifest.collections) ? manifest.collections : [];
  let addedAny = false;

  // Ensure default collections exist
  (window.DEFAULT_STUDIO_COLLECTIONS || []).forEach((dc) => {
    ensureCollectionForFolder(dc.id, dc.title);
  });

  // Register collections & photos defined in assets/js/collections-manifest.js
  manifestCols.forEach((entry) => {
    if (!entry || !entry.id) return;
    const col = ensureCollectionForFolder(entry.id, entry.title);
    if (Array.isArray(entry.files)) {
      entry.files.forEach((fname) => {
        const cleanFile = String(fname || '').trim();
        if (!cleanFile) return;
        const src = cleanFile.startsWith('http') || cleanFile.startsWith('assets/')
          ? cleanFile
          : `${baseFolder}/${col.id}/${encodeURI(cleanFile.replace(/^\/+/, ''))}`;
        const beforeLen = STUDIO_STATE.photos.length;
        addFolderPhotoIfMissing(col, src, formatTitleFromFilename(cleanFile));
        if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
      });
    }
  });

  // Also probe HTTP directory listing for any new subfolders or files when served over HTTP/HTTPS
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    for (const rootDir of [baseFolder, 'assets/img/portfolio']) {
      try {
        const res = await fetch(`${rootDir}/`, { cache: 'no-store' });
        if (!res.ok) continue;
        const text = await res.text();
        const doc = new DOMParser().parseFromString(text, 'text/html');
        const subdirs = [];
        doc.querySelectorAll('a').forEach((a) => {
          const href = (a.getAttribute('href') || '').trim();
          if (!href || href.startsWith('?') || href.startsWith('#') || href === '../' || href === './') return;
          const cleanName = decodeURIComponent(href.replace(/\/$/, '').split('/').pop());
          if (cleanName && !cleanName.includes('.')) {
            subdirs.push(cleanName);
          }
        });

        for (const sub of subdirs) {
          const col = ensureCollectionForFolder(sub);
          try {
            const subRes = await fetch(`${rootDir}/${encodeURIComponent(sub)}/`, { cache: 'no-store' });
            if (!subRes.ok) continue;
            const subHtml = await subRes.text();
            const subDoc = new DOMParser().parseFromString(subHtml, 'text/html');
            subDoc.querySelectorAll('a').forEach((link) => {
              const rawHref = (link.getAttribute('href') || '').trim();
              if (!/\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(rawHref)) return;
              const fileName = decodeURIComponent(rawHref.split('/').pop().split('?')[0]);
              const src = `${rootDir}/${sub}/${encodeURI(fileName)}`;
              const beforeLen = STUDIO_STATE.photos.length;
              addFolderPhotoIfMissing(col, src, formatTitleFromFilename(fileName));
              if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
            });
          } catch (e) {}
        }
      } catch (e) {}
    }
  }

  saveStudioData(true);
  if (showAlert) {
    alert(
      addedAny
        ? 'Detected collection folders and loaded new photos into their collections!'
        : 'Collection folders synced (including Landscape).'
    );
  }
}

async function scanCollectionFolders() {
  await syncCollectionsFromManifestAndFolders(true);
}

function handleFolderUpload(event) {
  const files = Array.from((event.target && event.target.files) || []);
  if (!files.length) return;

  const imageFiles = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif)$/i.test(f.name));
  if (!imageFiles.length) {
    alert('No image files found in the selected folder.');
    event.target.value = '';
    return;
  }

  const relPath = imageFiles[0].webkitRelativePath || '';
  const parts = relPath.split('/').filter(Boolean);
  let folderSlug = 'landscape';
  if (parts.length >= 2) {
    const parent = parts[parts.length - 2].toLowerCase();
    folderSlug = parent === 'collections' ? parts[parts.length - 1] : parent;
  }

  const col = ensureCollectionForFolder(folderSlug);
  let processed = 0;

  imageFiles.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const cleanName = file.name.replace(/\/$/, '');
      const repoPath = `assets/img/collections/${col.id}/${cleanName}`;
      const dataUrl = String(reader.result || '');
      STUDIO_STATE.photos.push({
        id: `photo-${col.id}-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
        title: formatTitleFromFilename(cleanName),
        category: col.id,
        categoryLabel: col.title,
        src: dataUrl || repoPath,
        repoPath,
        featured: true,
        order: STUDIO_STATE.photos.length
      });
      processed += 1;
      if (processed === imageFiles.length) {
        saveStudioData(true);
        openCollectionPhotos(col.id);
        alert(`Created/updated collection "${col.title}" with ${processed} photo(s) from folder "${folderSlug}".`);
      }
    };
    reader.readAsDataURL(file);
  });

  event.target.value = '';
}

function populateStudioManager() {
  const cols = getCollections();
  const photos = getPhotos();

  const photoColSelect = document.getElementById('mgr-photo-collection');
  if (photoColSelect) {
    const currentVal = photoColSelect.value;
    photoColSelect.innerHTML = cols
      .map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`)
      .join('');
    if (currentVal && cols.some((c) => c.id === currentVal)) {
      photoColSelect.value = currentVal;
    }
  }
    photoColSelect.onchange = syncCollectionFolderHint;
    syncCollectionFolderHint();

  const scrollerSrcSelect = document.getElementById('mgr-scroller-source');
  if (scrollerSrcSelect) {
    const folderCount = (STUDIO_STATE.scrollerFolderPhotos || []).length;
    const allCount = folderCount + photos.length;
    scrollerSrcSelect.innerHTML =
      `<option value="all">All Scroller + Gallery Photos (${allCount})</option>` +
      `<option value="folder">Scroller Folder: assets/img/scroller/ (${folderCount})</option>` +
      cols.map((c) => `<option value="${esc(c.id)}">Collection: ${esc(c.title)} (${photos.filter((p) => p.category === c.id).length})</option>`).join('');
    scrollerSrcSelect.value = STUDIO_STATE.scrollerSourceFilter || 'all';
  }

  const colListEl = document.getElementById('mgr-collections-list');
  if (colListEl) {
    colListEl.innerHTML = cols
      .map((c, idx) => {
        const count = photos.filter((p) => p.category === c.id).length;
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F5F8F6] border border-[#DCE7E1]">
            <div class="min-w-0 flex-1">
              <p class="font-display font-bold text-xs sm:text-sm text-[#18241E] truncate">${esc(c.title)} <span class="text-[#55655C] font-normal">(${count})</span></p>
              <p class="text-[11px] font-mono text-[#55655C] truncate">id: ${esc(c.id)}</p>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="toggleCollectionFeatured('${esc(c.id)}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                c.featured !== false
                  ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                  : 'bg-white text-[#55655C] border-[#DCE7E1]'
              }">${c.featured !== false ? 'Featured' : 'Hidden'}</button>
              <button type="button" onclick="moveCollection('${esc(c.id)}', -1)" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-xs font-bold disabled:opacity-35" title="Move Up">↑</button>
              <button type="button" onclick="moveCollection('${esc(c.id)}', 1)" ${idx === cols.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-xs font-bold disabled:opacity-35" title="Move Down">↓</button>
              <button type="button" onclick="renameCollection('${esc(c.id)}')" class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-[11px] font-semibold text-[#18241E]">Rename</button>
              <button type="button" onclick="deleteCollection('${esc(c.id)}')" class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-[11px] font-semibold text-[#55655C] hover:text-[#18241E]">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  const photoListEl = document.getElementById('mgr-photos-list');
  if (photoListEl) {
    if (!photos.length) {
      photoListEl.innerHTML = '<p class="text-xs text-[#55655C]">No photos added yet. Add a photo above using a file upload or image URL/path.</p>';
    } else {
      photoListEl.innerHTML = photos
        .map((p, idx) => `
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F5F8F6] border border-[#DCE7E1]">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <img src="${esc(p.src)}" alt="${esc(p.title)}" class="w-11 h-11 rounded-xl object-cover border border-[#DCE7E1] shrink-0 bg-white" />
              <div class="min-w-0">
                <p class="font-display font-bold text-xs text-[#18241E] truncate">${esc(p.title)}</p>
                <p class="text-[11px] text-[#2D6A4F] font-semibold truncate">${esc(getCollectionLabel(p.category))}</p>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="togglePhotoFeatured('${esc(p.id)}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                p.featured !== false
                  ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                  : 'bg-white text-[#55655C] border-[#DCE7E1]'
              }">${p.featured !== false ? 'Featured' : 'Standard'}</button>
              <button type="button" onclick="movePhoto('${esc(p.id)}', -1)" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-xs font-bold disabled:opacity-35" title="Move Earlier">↑</button>
              <button type="button" onclick="movePhoto('${esc(p.id)}', 1)" ${idx === photos.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-xs font-bold disabled:opacity-35" title="Move Later">↓</button>
              <button type="button" onclick="deletePhoto('${esc(p.id)}')" class="px-2 py-1 rounded-lg bg-white border border-[#DCE7E1] text-[11px] font-semibold text-[#55655C] hover:text-[#18241E]">Delete</button>
            </div>
          </div>
        `)
        .join('');
    }
  }
}

function handleAddCollection(e) {
  e.preventDefault();
  const titleInput = document.getElementById('mgr-new-col-title');
  const subInput = document.getElementById('mgr-new-col-sub');
  const title = (titleInput && titleInput.value || '').trim();
  if (!title) return;

  const baseId = slugifyCategory(title);
  let id = baseId;
  let n = 2;
  while (STUDIO_STATE.collections.some((c) => c.id === id)) {
    id = `${baseId}-${n++}`;
  }

  STUDIO_STATE.collections.push({
    id,
    title,
    subtitle: (subInput && subInput.value.trim()) || 'Open full gallery →',
    slotLabel: `Empty Photo Slot — ${id}`,
    featured: true,
    manual: true,
    order: STUDIO_STATE.collections.length
  });

  if (titleInput) titleInput.value = '';
  if (subInput) subInput.value = '';
  saveStudioData(true);
}

function toggleCollectionFeatured(id) {
  const col = STUDIO_STATE.collections.find((c) => c.id === id);
  if (!col) return;
  col.featured = col.featured === false ? true : false;
  saveStudioData(true);
}

function moveCollection(id, delta) {
  normalizeOrders();
  const idx = STUDIO_STATE.collections.findIndex((c) => c.id === id);
  const targetIdx = idx + delta;
  if (idx < 0 || targetIdx < 0 || targetIdx >= STUDIO_STATE.collections.length) return;
  const temp = STUDIO_STATE.collections[idx].order;
  STUDIO_STATE.collections[idx].order = STUDIO_STATE.collections[targetIdx].order;
  STUDIO_STATE.collections[targetIdx].order = temp;
  saveStudioData(true);
}

function renameCollection(id) {
  const col = STUDIO_STATE.collections.find((c) => c.id === id);
  if (!col) return;
  const nextTitle = prompt('New collection name:', col.title);
  if (!nextTitle || !nextTitle.trim()) return;
  col.title = nextTitle.trim();
  STUDIO_STATE.photos.forEach((p) => {
    if (p.category === id) p.categoryLabel = col.title;
  });
  saveStudioData(true);
}

function deleteCollection(id) {
  if (STUDIO_STATE.collections.length <= 1) {
    alert('Keep at least one collection in your studio.');
    return;
  }
  STUDIO_STATE.collections = STUDIO_STATE.collections.filter((c) => c.id !== id);
  const fallbackId = STUDIO_STATE.collections[0].id;
  const fallbackTitle = STUDIO_STATE.collections[0].title;
  STUDIO_STATE.photos.forEach((p) => {
    if (p.category === id) {
      p.category = fallbackId;
      p.categoryLabel = fallbackTitle;
    }
  });
  if (STUDIO_STATE.filter === id) STUDIO_STATE.filter = 'all';
  saveStudioData(true);
}

function handleAddPhoto(e) {
  e.preventDefault();
  const titleEl = document.getElementById('mgr-photo-title');
  const colEl = document.getElementById('mgr-photo-collection');
  const urlEl = document.getElementById('mgr-photo-url');
  const fileEl = document.getElementById('mgr-photo-file');
  const featEl = document.getElementById('mgr-photo-featured');

  const category = colEl ? colEl.value : (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'portraits-graduation';
  const categoryLabel = getCollectionLabel(category);
  const title = (titleEl && titleEl.value.trim()) || 'Studio Frame';
  const featured = featEl ? featEl.checked : true;
  const manualSrc = urlEl ? urlEl.value.trim() : '';
  const file = fileEl && fileEl.files && fileEl.files[0];

  const commitPhoto = (srcVal) => {
    if (!srcVal) {
      alert('Please choose an image file or enter an image URL/path.');
      return;
    }
    STUDIO_STATE.photos.push({
      id: `photo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      category,
      categoryLabel,
      src: srcVal,
      featured,
      order: STUDIO_STATE.photos.length
    });
    if (titleEl) titleEl.value = '';
    if (urlEl) urlEl.value = '';
    if (fileEl) fileEl.value = '';
    saveStudioData(true);
  };

  if (file) {
    const reader = new FileReader();
    reader.onload = () => commitPhoto(String(reader.result || ''));
    reader.readAsDataURL(file);
  } else {
    commitPhoto(manualSrc);
  }
}

function togglePhotoFeatured(id) {
  const p = STUDIO_STATE.photos.find((item) => item.id === id);
  if (!p) return;
  p.featured = p.featured === false ? true : false;
  saveStudioData(true);
}

function movePhoto(id, delta) {
  normalizeOrders();
  const idx = STUDIO_STATE.photos.findIndex((item) => item.id === id);
  const targetIdx = idx + delta;
  if (idx < 0 || targetIdx < 0 || targetIdx >= STUDIO_STATE.photos.length) return;
  const temp = STUDIO_STATE.photos[idx].order;
  STUDIO_STATE.photos[idx].order = STUDIO_STATE.photos[targetIdx].order;
  STUDIO_STATE.photos[targetIdx].order = temp;
  saveStudioData(true);
}

function deletePhoto(id) {
  STUDIO_STATE.photos = STUDIO_STATE.photos.filter((item) => item.id !== id);
  STUDIO_STATE.heroIds = STUDIO_STATE.heroIds.filter((hid) => hid !== id);
  saveStudioData(true);
}

function exportStudioJSON() {
  const payload = {
    collections: getCollections(),
    photos: getPhotos()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ktagged-studio-config.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importStudioJSON(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (Array.isArray(parsed.collections) && parsed.collections.length) {
        STUDIO_STATE.collections = parsed.collections.map((c, idx) => ({
          id: c.id || slugifyCategory(c.title),
          title: c.title || c.id,
          subtitle: c.subtitle || 'Open full gallery →',
          slotLabel: c.slotLabel || `Empty Photo Slot — ${c.id || slugifyCategory(c.title)}`,
          featured: c.featured !== false,
          order: typeof c.order === 'number' ? c.order : idx
        }));
      }
      if (Array.isArray(parsed.photos)) {
        STUDIO_STATE.photos = parsed.photos.map((p, idx) => ({
          id: p.id || `photo-${idx}-${Date.now()}`,
          title: p.title || `Frame ${idx + 1}`,
          category: p.category || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'portraits-graduation',
          categoryLabel: p.categoryLabel || '',
          src: p.src || '',
          featured: p.featured !== false,
          order: typeof p.order === 'number' ? p.order : idx
        }));
      }
      saveStudioData(true);
    } catch (err) {
      alert('Invalid JSON file.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

let lightboxIndex = 0;
function showLightbox() {
  const p = STUDIO_STATE.visible[lightboxIndex];
  if (!p) return;
  document.getElementById('lightbox-img').src = p.src;
  document.getElementById('lightbox-title').textContent = p.title;
  document.getElementById('lightbox-meta').textContent = p.categoryLabel || getCollectionLabel(p.category);
  const m = document.getElementById('lightbox-modal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}
function openLightbox(i) { lightboxIndex = i; showLightbox(); }
function openLightboxById(id) {
  STUDIO_STATE.visible = [...(STUDIO_STATE.scrollerFolderPhotos || []), ...getPhotos()];
  openLightbox(Math.max(0, STUDIO_STATE.visible.findIndex((p) => p.id === id)));
}
function closeLightbox() {
  const m = document.getElementById('lightbox-modal');
  m.classList.add('hidden');
  m.classList.remove('flex');
}
function navigateLightbox(step, e) {
  if (e) e.stopPropagation();
  const n = STUDIO_STATE.visible.length;
  if (!n) return;
  lightboxIndex = (lightboxIndex + step + n) % n;
  showLightbox();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeLightbox();
    toggleStudioManager(false);
  }
  if (e.key === 'ArrowLeft') navigateLightbox(-1);
  if (e.key === 'ArrowRight') navigateLightbox(1);
});
