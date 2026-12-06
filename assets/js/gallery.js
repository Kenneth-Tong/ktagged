const STORAGE_KEYS = {
  collections: 'ktagged_dynamic_collections_v2',
  photos: 'ktagged_dynamic_photos_v2',
  hero: 'ktagged_dynamic_hero_v2'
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
STUDIO_STATE.scrollerSourceFilter = 'folder';

const LEGACY_PLACEHOLDER_IDS = new Set([
  'portraits-graduation',
  'headshots-editorial',
  'events-athletics',
  'city-scenic-editorial'
]);

function formatTitleFromFilename(filename) {
  const clean = String(filename || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  return clean
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .trim() || 'Photo';
}

function isImageFilename(name) {
  return /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(String(name || '').trim());
}

function buildAssetSrc(folderPath, fileName) {
  const cleanFolder = String(folderPath || '').replace(/\/+$/, '');
  const cleanFile = String(fileName || '').trim().replace(/^\/+/, '');
  if (!cleanFile) return '';
  if (cleanFile.startsWith('http') || cleanFile.startsWith('/') || cleanFile.startsWith('assets/')) {
    return cleanFile;
  }
  return `${cleanFolder}/${encodeURI(cleanFile)}`;
}

function detectGitHubRepoInfo() {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const branch = manifest.githubBranch || 'main';
  if (manifest.githubRepo && manifest.githubRepo.includes('/')) {
    return { repo: manifest.githubRepo.trim(), branch };
  }
  const host = (window.location.hostname || '').toLowerCase();
  if (host.endsWith('.github.io')) {
    const owner = host.replace(/\.github\.io$/, '');
    const pathParts = (window.location.pathname || '/').split('/').filter(Boolean);
    const repoName = pathParts[0] || `${owner}.github.io`;
    return { repo: `${owner}/${repoName}`, branch };
  }
  return null;
}

async function listDirectoryEntries(dirUrl) {
  const cleanPath = String(dirUrl || '').replace(/^\/+|\/+$/g, '');
  const dirs = [];
  const files = [];
  const seenDirs = new Set();
  const seenFiles = new Set();

  // 1. Try GitHub Contents API when hosted on GitHub Pages so folders & files are discovered dynamically
  const gh = detectGitHubRepoInfo();
  if (gh && gh.repo) {
    try {
      const apiUrl = `https://api.github.com/repos/${gh.repo}/contents/${encodeURI(cleanPath)}?ref=${encodeURIComponent(gh.branch)}`;
      const res = await fetch(apiUrl, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const items = await res.json();
        if (Array.isArray(items)) {
          items.forEach((item) => {
            if (!item || !item.name || item.name.startsWith('.')) return;
            if (item.type === 'dir' && !seenDirs.has(item.name)) {
              seenDirs.add(item.name);
              dirs.push(item.name);
            } else if (item.type === 'file' && isImageFilename(item.name) && !seenFiles.has(item.name)) {
              seenFiles.add(item.name);
              files.push(item.name);
            }
          });
          return { dirs, files, source: 'github-api' };
        }
      }
    } catch (e) {}
  }

  // 2. Fallback: HTTP directory listing (for local dev servers like python -m http.server, Live Server, Caddy, Nginx)
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    try {
      const res = await fetch(`${cleanPath}/`, { cache: 'no-store' });
      if (res.ok) {
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('a').forEach((a) => {
          const rawHref = (a.getAttribute('href') || '').trim();
          if (!rawHref || rawHref.startsWith('?') || rawHref.startsWith('#') || rawHref === '../' || rawHref === './') return;
          const decoded = decodeURIComponent(rawHref.split('?')[0]);
          if (decoded.endsWith('/')) {
            const folderName = decoded.replace(/\/+$/, '').split('/').pop();
            if (folderName && folderName !== '.' && folderName !== '..' && !seenDirs.has(folderName)) {
              seenDirs.add(folderName);
              dirs.push(folderName);
            }
          } else if (isImageFilename(decoded)) {
            const fileName = decoded.split('/').pop();
            if (fileName && !seenFiles.has(fileName)) {
              seenFiles.add(fileName);
              files.push(fileName);
            }
          }
        });
        if (dirs.length || files.length) {
          return { dirs, files, source: 'http-index' };
        }
      }
    } catch (e) {}
  }

  return { dirs, files, source: 'none' };
}

async function discoverFeaturedFolderPhotos() {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const featuredFolder = (manifest.featuredFolder || 'assets/img/featured').replace(/\/+$/, '');
  const manifestFeatured = Array.isArray(manifest.featuredFiles) ? manifest.featuredFiles : [];
  const found = [];
  const seen = new Set();

  const pushFeatured = (raw) => {
    if (!raw || !isImageFilename(raw)) return;
    const src = buildAssetSrc(featuredFolder, raw);
    if (!src || seen.has(src)) return;
    seen.add(src);
    found.push({
      id: `featured-img-${found.length}-${btoa(unescape(encodeURIComponent(src))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10)}`,
      title: formatTitleFromFilename(src),
      category: 'featured',
      categoryLabel: 'Featured Home',
      src,
      featured: true,
      fromFeaturedFolder: true,
      order: found.length
    });
  };

  const dirListing = await listDirectoryEntries(featuredFolder);
  if (dirListing.files.length) {
    dirListing.files.forEach(pushFeatured);
  } else {
    manifestFeatured.forEach(pushFeatured);
  }

  STUDIO_STATE.featuredFolderPhotos = found;
  renderHeroSlots();
}

async function discoverScrollerFolderPhotos() {
  const folder = (window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.folder) || 'assets/img/scroller';
  const manifestFiles = Array.isArray(window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.files)
    ? window.SCROLLER_FOLDER_CONFIG.files
    : [];

  const discovered = [];
  const seenSrc = new Set();

  const addFile = (rawName) => {
    if (!rawName || !isImageFilename(rawName)) return;
    const src = buildAssetSrc(folder, rawName);
    if (!src || seenSrc.has(src)) return;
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

  const listing = await listDirectoryEntries(folder);
  if (listing.files.length) {
    listing.files.forEach(addFile);
  } else {
    manifestFiles.forEach(addFile);
  }

  STUDIO_STATE.scrollerFolderPhotos = discovered;
  renderRibbon();
  populateStudioManager();
}

function humanizeFolderTitle(folderSlug) {
  const clean = String(folderSlug || '').trim();
  if (!clean) return 'Collection';
  if (clean.toLowerCase() === 'landscape' || clean.toLowerCase() === 'landscapes') return 'Landscape';
  // If the folder already has uppercase letters (like "Events" or "Portraits"), preserve its clean title
  if (/[A-Z]/.test(clean) && !/[-_]/.test(clean)) {
    return clean;
  }
  return clean
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .trim();
}

function ensureCollectionForFolder(folderName, customTitle) {
  const id = slugifyCategory(folderName);
  let col = STUDIO_STATE.collections.find((c) => c.id === id);
  if (!col) {
    col = {
      id,
      folderName: folderName || id,
      title: customTitle || humanizeFolderTitle(folderName),
      subtitle: 'Open collection photos →',
      slotLabel: `Empty Photo Slot — ${folderName || id}`,
      featured: true,
      fromFolder: true,
      order: STUDIO_STATE.collections.length
    };
    STUDIO_STATE.collections.push(col);
  } else {
    col.fromFolder = true;
    if (folderName) col.folderName = folderName;
    if (customTitle) col.title = customTitle;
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

  // Always strip old legacy placeholder collections unless they have real photos or were explicitly created manually
  STUDIO_STATE.collections = STUDIO_STATE.collections.filter(
    (c) => !LEGACY_PLACEHOLDER_IDS.has(c.id) || c.manual === true
  );

  // Discover real subfolders in assets/img/collections/
  const rootListing = await listDirectoryEntries(baseFolder);
  const validFolderSlugs = new Set();

  if (rootListing.dirs.length > 0) {
    // Live folder listing succeeded: ONLY folders physically inside assets/img/collections/ are valid
    rootListing.dirs.forEach((d) => validFolderSlugs.add(slugifyCategory(d)));
  } else {
    // Static/offline fallback: use collections declared in collections-manifest.js
    manifestCols.forEach((entry) => {
      if (entry && entry.id) validFolderSlugs.add(slugifyCategory(entry.id));
    });
  }

  // Strictly remove any collection not present in validFolderSlugs (unless added manually by the user)
  STUDIO_STATE.collections = STUDIO_STATE.collections.filter(
    (c) => validFolderSlugs.has(c.id) || c.manual === true
  );
  STUDIO_STATE.photos = STUDIO_STATE.photos.filter(
    (p) => validFolderSlugs.has(p.category) || STUDIO_STATE.collections.some((c) => c.id === p.category && c.manual === true)
  );

  if (rootListing.dirs.length > 0) {
    // Load directly from discovered folders in assets/img/collections/<FolderName>/
    for (const actualFolderName of rootListing.dirs) {
      const slug = slugifyCategory(actualFolderName);
      const manifestMatch = manifestCols.find((m) => slugifyCategory(m.id) === slug);
      const col = ensureCollectionForFolder(
        actualFolderName,
        (manifestMatch && manifestMatch.title) || humanizeFolderTitle(actualFolderName)
      );

      const subListing = await listDirectoryEntries(`${baseFolder}/${actualFolderName}`);
      const filesToLoad = subListing.files.length
        ? subListing.files
        : (manifestMatch && Array.isArray(manifestMatch.files) ? manifestMatch.files : []);

      // Remove stale photos from this collection that no longer exist in the folder
      if (subListing.files.length) {
        const allowedSrcs = new Set(subListing.files.map((fn) => buildAssetSrc(`${baseFolder}/${actualFolderName}`, fn)));
        STUDIO_STATE.photos = STUDIO_STATE.photos.filter(
          (p) => p.category !== col.id || allowedSrcs.has(p.src) || p.src.startsWith('data:')
        );
      }

      filesToLoad.forEach((fileName) => {
        const src = buildAssetSrc(`${baseFolder}/${actualFolderName}`, fileName);
        const beforeLen = STUDIO_STATE.photos.length;
        addFolderPhotoIfMissing(col, src, formatTitleFromFilename(fileName));
        if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
      });
    }
  } else {
    // Load from collections-manifest.js using exact folderName casing
    manifestCols.forEach((entry) => {
      if (!entry || !entry.id) return;
      const actualFolder = entry.folderName || entry.title || entry.id;
      const col = ensureCollectionForFolder(actualFolder, entry.title);
      if (Array.isArray(entry.files)) {
        entry.files.forEach((fname) => {
          const cleanFile = String(fname || '').trim();
          if (!cleanFile) return;
          const src = buildAssetSrc(`${baseFolder}/${actualFolder}`, cleanFile);
          const beforeLen = STUDIO_STATE.photos.length;
          addFolderPhotoIfMissing(col, src, formatTitleFromFilename(cleanFile));
          if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
        });
      }
    });
  }

  await discoverFeaturedFolderPhotos();
  saveStudioData(true);

  if (showAlert) {
    alert(
      addedAny
        ? 'Synced collections directly from your img folders and loaded new photos!'
        : `Synced ${getCollections().length} collection(s) from your img/collections folder.`
    );
  }
}

async function scanCollectionFolders() {
  await syncCollectionsFromManifestAndFolders(true);
}

function handleFolderUpload(event) {
  const files = Array.from((event.target && event.target.files) || []);
  if (!files.length) return;

  const imageFiles = files.filter((f) => f.type.startsWith('image/') || isImageFilename(f.name));
  if (!imageFiles.length) {
    alert('No image files found in the selected folder.');
    event.target.value = '';
    return;
  }

  const relPath = imageFiles[0].webkitRelativePath || '';
  const parts = relPath.split('/').filter(Boolean);
  let rawFolderName = 'Landscape';
  if (parts.length >= 2) {
    const parent = parts[parts.length - 2];
    rawFolderName = parent.toLowerCase() === 'collections' ? parts[parts.length - 1] : parent;
  }

  const col = ensureCollectionForFolder(rawFolderName);
  col.manual = true;
  let processed = 0;

  imageFiles.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const cleanName = file.name.replace(/\/$/, '');
      const repoPath = `assets/img/collections/${col.folderName || col.id}/${cleanName}`;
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
        alert(`Added collection "${col.title}" with ${processed} photo(s) from folder "${rawFolderName}".`);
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
