const STORAGE_KEYS = {
  collections: 'ktagged_dynamic_collections_v4',
  photos: 'ktagged_dynamic_photos_v4',
  hero: 'ktagged_dynamic_hero_v4'
};

const STUDIO_STATE = {
  collections: [],
  photos: [],
  heroIds: [],
  featuredFolderPhotos: [],
  scrollerFolderPhotos: [],
  scrollerSourceFilter: 'folder',
  inquiries: [],
  workViewMode: 'collections', // 'collections' | 'collection-detail' | 'photos'
  activeCollectionId: null,
  activeSubcategoryId: 'all',
  filter: 'all',
  visible: [],
  manualSliderOffset: 0
};

const LEGACY_PLACEHOLDER_IDS = new Set([
  'portraits-graduation',
  'headshots-editorial',
  'events-athletics',
  'city-scenic-editorial'
]);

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



function getImgFallbackCandidates(src) {
  if (!src || src.startsWith('data:') || src.startsWith('http')) return [];
  const clean = src.replace(/^\/+/, '');
  const basePath = (window.location.pathname || '/').replace(/[^/]*$/, '');
  const candidates = [];
  if (!src.startsWith('/')) {
    candidates.push('/' + clean);
  }
  if (basePath && basePath !== '/') {
    candidates.push((basePath + clean).replace(/\/+/g, '/'));
  }
  if (/\.jpeg$/i.test(clean)) {
    candidates.push(clean.replace(/\.jpeg$/i, '.jpg'));
    candidates.push('/' + clean.replace(/\.jpeg$/i, '.jpg'));
  } else if (/\.jpg$/i.test(clean)) {
    candidates.push(clean.replace(/\.jpg$/i, '.jpeg'));
    candidates.push('/' + clean.replace(/\.jpg$/i, '.jpeg'));
  }
  return [...new Set(candidates)].filter((c) => c !== src);
}

function smartImgError(imgEl, fallbackSelector) {
  if (!imgEl) return;
  const currentSrc = imgEl.getAttribute('src') || '';
  let tried = [];
  try {
    tried = JSON.parse(imgEl.getAttribute('data-tried-srcs') || '[]');
  } catch (e) {
    tried = [];
  }
  if (!tried.includes(currentSrc)) tried.push(currentSrc);
  const candidates = getImgFallbackCandidates(imgEl.getAttribute('data-orig-src') || currentSrc);
  const nextSrc = candidates.find((c) => !tried.includes(c));
  if (nextSrc) {
    imgEl.setAttribute('data-tried-srcs', JSON.stringify(tried));
    imgEl.setAttribute('src', nextSrc);
    return;
  }
  handleImgError(imgEl, fallbackSelector);
}

function handleImgError(imgEl, fallbackSelector) {
  if (!imgEl) return;
  imgEl.style.display = 'none';
  if (fallbackSelector && imgEl.parentElement) {
    const fb = imgEl.parentElement.querySelector(fallbackSelector);
    if (fb) fb.classList.remove('hidden');
  }
}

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

function formatTitleFromFilename(filename) {
  let raw = String(filename || '').split('/').pop();
  try { raw = decodeURIComponent(raw); } catch (e) { raw = raw.replace(/%20/g, ' '); }
  const clean = raw.replace(/\.[a-z0-9]+$/i, '');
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
  const host = (window.location.hostname || '').toLowerCase();
  if (host.endsWith('.github.io')) {
    const owner = host.replace(/\.github\.io$/, '');
    const pathParts = (window.location.pathname || '/').split('/').filter(Boolean);
    const repoName = pathParts[0] || `${owner}.github.io`;
    return { repo: `${owner}/${repoName}`, branch };
  }
  if (manifest.githubRepo && manifest.githubRepo.includes('/')) {
    return { repo: manifest.githubRepo.trim(), branch };
  }
  return null;
}

let _cachedGitHubTree = null;
let _treePromise = null;

async function _loadImageTree() {
  // 1. Prebuilt index written by the "Update image index" GitHub Action:
  //    one tiny same-site file, no API limits, loads in a few milliseconds.
  try {
    const res = await fetch('assets/img-index.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.files) && data.files.length) {
        // Photos that have a thumbnail (used by thumbSrc below).
        window.THUMB_SET = new Set(Object.keys(data.dims || {}));
        _cachedGitHubTree = data.files.map((path) => ({ path, type: 'blob' }));
        return _cachedGitHubTree;
      }
    }
  } catch (e) {}

  // 2. Fallback: live GitHub API (slow and rate-limited, only used if the index is missing)
  const gh = detectGitHubRepoInfo();
  if (!gh || !gh.repo) return null;
  for (const br of [gh.branch, 'main', 'master']) {
    if (!br) continue;
    try {
      const treeUrl = `https://api.github.com/repos/${gh.repo}/git/trees/${encodeURIComponent(br)}?recursive=1`;
      const res = await fetch(treeUrl, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.tree)) {
          _cachedGitHubTree = data.tree;
          return _cachedGitHubTree;
        }
      }
    } catch (e) {}
  }
  return null;
}

function fetchGitHubImgTree() {
  if (_cachedGitHubTree) return Promise.resolve(_cachedGitHubTree);
  if (!_treePromise) {
    _treePromise = _loadImageTree().then((t) => { if (!t) _treePromise = null; return t; });
  }
  return _treePromise;
}

// Start fetching the folder list the moment the script loads, not after the page finishes setting up.
fetchGitHubImgTree();

async function listDirectoryEntries(dirUrl) {
  const cleanPath = String(dirUrl || '').replace(/^\/+|\/+$/g, '');
  const dirs = [];
  const files = [];
  const seenDirs = new Set();
  const seenFiles = new Set();

  // 1. Try recursive GitHub Git Tree first (fast, single API call, finds every file regardless of name)
  const tree = await fetchGitHubImgTree();
  if (Array.isArray(tree)) {
    const prefix = cleanPath + '/';
    tree.forEach((node) => {
      if (!node || !node.path || !node.path.startsWith(prefix)) return;
      const rest = node.path.slice(prefix.length);
      if (!rest || rest.startsWith('.')) return;
      const parts = rest.split('/');
      if (parts.length === 1) {
        if (node.type === 'tree' && !seenDirs.has(parts[0])) {
          seenDirs.add(parts[0]);
          dirs.push(parts[0]);
        } else if (node.type === 'blob' && isImageFilename(parts[0]) && !seenFiles.has(parts[0])) {
          seenFiles.add(parts[0]);
          files.push(parts[0]);
        }
      } else if (parts.length > 1) {
        if (!seenDirs.has(parts[0])) {
          seenDirs.add(parts[0]);
          dirs.push(parts[0]);
        }
      }
    });
    return { dirs, files, source: 'github-tree' };
  }

  // 2. Fallback to GitHub Contents API for single directory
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

  // 3. Fallback to HTTP directory listing (for local dev servers)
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

function humanizeFolderTitle(folderSlug) {
  const clean = String(folderSlug || '').trim();
  if (!clean) return 'Collection';
  const lower = clean.toLowerCase();
  if (lower === 'landscape' || lower === 'landscapes') return 'Landscape';
  if (lower === 'linkedin-headshots' || lower === 'linkedin') return 'LinkedIn Headshots';
  if (lower === 'instagram') return 'Instagram';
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
      subtitle: 'Open collection & subfolders →',
      slotLabel: `Empty Photo Slot — ${folderName || id}`,
      featured: true,
      fromFolder: true,
      subcollections: [],
      order: STUDIO_STATE.collections.length
    };
    STUDIO_STATE.collections.push(col);
  } else {
    col.fromFolder = true;
    if (folderName) col.folderName = folderName;
    if (customTitle) col.title = customTitle;
    if (!Array.isArray(col.subcollections)) col.subcollections = [];
  }
  return col;
}

function ensureSubcollectionForFolder(col, subFolderName, customTitle) {
  if (!col || !subFolderName) return null;
  if (!Array.isArray(col.subcollections)) col.subcollections = [];
  const subId = slugifyCategory(subFolderName);
  let sub = col.subcollections.find((s) => s.id === subId);
  if (!sub) {
    sub = {
      id: subId,
      folderName: subFolderName,
      title: customTitle || humanizeFolderTitle(subFolderName),
      order: col.subcollections.length
    };
    col.subcollections.push(sub);
  } else {
    if (subFolderName) sub.folderName = subFolderName;
    if (customTitle) sub.title = customTitle;
  }
  return sub;
}

function getSubcollectionLabel(col, subcategoryId) {
  if (!subcategoryId) return '';
  const targetCol = typeof col === 'string'
    ? STUDIO_STATE.collections.find((c) => c.id === col)
    : col;
  if (targetCol && Array.isArray(targetCol.subcollections)) {
    const found = targetCol.subcollections.find((s) => s.id === subcategoryId);
    if (found) return found.title;
  }
  return humanizeFolderTitle(subcategoryId);
}

function addFolderPhotoIfMissing(col, src, title, subcategoryId = '', subcategoryLabel = '') {
  if (!src) return;
  const exists = STUDIO_STATE.photos.some(
    (p) => p.category === col.id && p.src === src && (p.subcategory || '') === (subcategoryId || '')
  );
  if (exists) return;
  STUDIO_STATE.photos.push({
    id: `photo-${col.id}-${subcategoryId || 'root'}-${btoa(unescape(encodeURIComponent(src))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}-${STUDIO_STATE.photos.length}`,
    title: title || formatTitleFromFilename(src),
    category: col.id,
    categoryLabel: col.title,
    subcategory: subcategoryId || '',
    subcategoryLabel: subcategoryId ? (subcategoryLabel || getSubcollectionLabel(col, subcategoryId)) : '',
    src,
    featured: true,
    order: STUDIO_STATE.photos.length
  });
}

function seedFromManifestSync() {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const baseFolder = (manifest.baseFolder || 'assets/img/collections').replace(/\/+$/, '');
  const manifestCols = Array.isArray(manifest.collections) ? manifest.collections : [];

  STUDIO_STATE.collections = STUDIO_STATE.collections.filter(
    (c) => !LEGACY_PLACEHOLDER_IDS.has(c.id) || c.manual === true
  );

  manifestCols.forEach((entry) => {
    if (!entry || !entry.id) return;
    const actualFolder = entry.folderName || entry.id;
    const col = ensureCollectionForFolder(actualFolder, entry.title);

    if (Array.isArray(entry.files)) {
      entry.files.forEach((fname) => {
        const cleanFile = String(fname || '').trim();
        if (!cleanFile) return;
        const src = buildAssetSrc(`${baseFolder}/${actualFolder}`, cleanFile);
        addFolderPhotoIfMissing(col, src, formatTitleFromFilename(cleanFile));
      });
    }

    if (Array.isArray(entry.subcollections)) {
      entry.subcollections.forEach((subEntry) => {
        if (!subEntry) return;
        const subFolder = typeof subEntry === 'string' ? subEntry : (subEntry.folderName || subEntry.id);
        const subTitle = typeof subEntry === 'string' ? humanizeFolderTitle(subEntry) : subEntry.title;
        const subObj = ensureSubcollectionForFolder(col, subFolder, subTitle);
        const subFiles = typeof subEntry === 'object' && Array.isArray(subEntry.files) ? subEntry.files : [];
        subFiles.forEach((fname) => {
          const cleanFile = String(fname || '').trim();
          if (!cleanFile) return;
          const src = buildAssetSrc(`${baseFolder}/${actualFolder}/${subObj.folderName}`, cleanFile);
          addFolderPhotoIfMissing(col, src, formatTitleFromFilename(cleanFile), subObj.id, subObj.title);
        });
      });
    }
  });

  const featuredFolder = (manifest.featuredFolder || 'assets/img/featured').replace(/\/+$/, '');
  const manifestFeatured = Array.isArray(manifest.featuredFiles) ? manifest.featuredFiles : [];
  if (manifestFeatured.length) {
    STUDIO_STATE.featuredFolderPhotos = manifestFeatured
      .filter((f) => f && isImageFilename(f))
      .map((f, idx) => {
        const src = buildAssetSrc(featuredFolder, f);
        return {
          id: `featured-img-${idx}`,
          title: formatTitleFromFilename(src),
          category: 'featured',
          categoryLabel: 'Featured Home',
          src,
          featured: true,
          fromFeaturedFolder: true,
          order: idx
        };
      });
  }

  const scrollerConfig = window.SCROLLER_FOLDER_CONFIG || {};
  const scrollerFolder = (scrollerConfig.folder || 'assets/img/scroller').replace(/\/+$/, '');
  const scrollerFiles = Array.isArray(scrollerConfig.files) ? scrollerConfig.files : [];
  if (scrollerFiles.length) {
    STUDIO_STATE.scrollerFolderPhotos = scrollerFiles
      .filter((f) => f && isImageFilename(f))
      .map((f, idx) => {
        const src = buildAssetSrc(scrollerFolder, f);
        return {
          id: `scroller-file-${idx}`,
          title: formatTitleFromFilename(src),
          category: 'scroller-folder',
          categoryLabel: 'Scroller Folder',
          src,
          featured: true,
          fromScrollerFolder: true,
          order: idx
        };
      });
  }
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

  manifestFeatured.forEach(pushFeatured);
  const dirListing = await listDirectoryEntries(featuredFolder);
  dirListing.files.forEach(pushFeatured);

  if (found.length) {
    STUDIO_STATE.featuredFolderPhotos = found;
  } else if (dirListing.source !== 'none') {
    STUDIO_STATE.featuredFolderPhotos = [];
  }
  renderHeroSlots();
}

function extractNumericOrderKey(name) {
  const str = String(name || '');
  const match = str.match(/(\d+)/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return parseInt(match[1], 10);
}

async function discoverScrollerFolderPhotos() {
  const folder = (window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.folder) || 'assets/img/scroller';
  const manifestFiles = Array.isArray(window.SCROLLER_FOLDER_CONFIG && window.SCROLLER_FOLDER_CONFIG.files)
    ? window.SCROLLER_FOLDER_CONFIG.files
    : [];

  const discovered = [];
  const seenSrc = new Set();

  const addFile = (rawName, orderRank = 0) => {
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
      _sortRank: orderRank,
      order: discovered.length
    });
  };

  manifestFiles.forEach((f, i) => addFile(f, i));
  const listing = await listDirectoryEntries(folder);

  // Scan numbered subfolders inside assets/img/scroller/ (e.g., 01/, 02/, 03/) in numeric order first
  if (listing.dirs && listing.dirs.length) {
    const sortedDirs = [...listing.dirs].sort((a, b) => {
      const na = extractNumericOrderKey(a);
      const nb = extractNumericOrderKey(b);
      if (na !== nb) return na - nb;
      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    });

    for (let dIdx = 0; dIdx < sortedDirs.length; dIdx++) {
      const subDir = sortedDirs[dIdx];
      const subRes = await listDirectoryEntries(`${folder}/${subDir}`);
      const sortedSubFiles = [...(subRes.files || [])].sort((a, b) =>
        String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
      );
      sortedSubFiles.forEach((f, fIdx) => {
        addFile(`${subDir}/${f}`, dIdx * 10000 + fIdx);
      });
    }
  }

  // Also include any root-level files in assets/img/scroller/
  const sortedRootFiles = [...(listing.files || [])].sort((a, b) =>
    String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
  );
  sortedRootFiles.forEach((f, rIdx) => {
    addFile(f, 1000000 + rIdx);
  });

  discovered.sort((a, b) => (a._sortRank ?? a.order) - (b._sortRank ?? b.order));
  discovered.forEach((item, idx) => {
    item.order = idx;
  });

  if (discovered.length) {
    STUDIO_STATE.scrollerFolderPhotos = discovered;
  } else if (listing.source !== 'none') {
    STUDIO_STATE.scrollerFolderPhotos = [];
  }
  renderRibbon();
  populateStudioManager();
}

async function syncCollectionsFromManifestAndFolders(showAlert = false) {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const baseFolder = (manifest.baseFolder || 'assets/img/collections').replace(/\/+$/, '');
  const manifestCols = Array.isArray(manifest.collections) ? manifest.collections : [];
  let addedAny = false;

  seedFromManifestSync();

  const rootListing = await listDirectoryEntries(baseFolder);
  if (rootListing.dirs.length > 0) {
    const discoveredSlugs = new Set(rootListing.dirs.map((d) => slugifyCategory(d)));
    manifestCols.forEach((entry) => {
      if (entry && entry.id) discoveredSlugs.add(slugifyCategory(entry.id));
    });

    STUDIO_STATE.collections = STUDIO_STATE.collections.filter(
      (c) => discoveredSlugs.has(c.id) || c.manual === true
    );

    for (const actualFolderName of rootListing.dirs) {
      const slug = slugifyCategory(actualFolderName);
      const manifestMatch = manifestCols.find((m) => slugifyCategory(m.id) === slug);
      const col = ensureCollectionForFolder(
        actualFolderName,
        (manifestMatch && manifestMatch.title) || humanizeFolderTitle(actualFolderName)
      );

      const subListing = await listDirectoryEntries(`${baseFolder}/${actualFolderName}`);
      subListing.files.forEach((fileName) => {
        const src = buildAssetSrc(`${baseFolder}/${actualFolderName}`, fileName);
        const beforeLen = STUDIO_STATE.photos.length;
        addFolderPhotoIfMissing(col, src, formatTitleFromFilename(fileName));
        if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
      });

      // Discover nested subfolders inside this collection folder (e.g., portraits/linkedin-headshots)
      if (subListing.dirs.length > 0) {
        for (const nestedDirName of subListing.dirs) {
          const manifestSub =
            manifestMatch && Array.isArray(manifestMatch.subcollections)
              ? manifestMatch.subcollections.find(
                  (s) => slugifyCategory(typeof s === 'string' ? s : s.id) === slugifyCategory(nestedDirName)
                )
              : null;
          const customSubTitle =
            manifestSub && typeof manifestSub === 'object' ? manifestSub.title : humanizeFolderTitle(nestedDirName);
          const subObj = ensureSubcollectionForFolder(col, nestedDirName, customSubTitle);

          const nestedFilesListing = await listDirectoryEntries(`${baseFolder}/${actualFolderName}/${nestedDirName}`);
          nestedFilesListing.files.forEach((fileName) => {
            const src = buildAssetSrc(`${baseFolder}/${actualFolderName}/${nestedDirName}`, fileName);
            const beforeLen = STUDIO_STATE.photos.length;
            addFolderPhotoIfMissing(col, src, formatTitleFromFilename(fileName), subObj.id, subObj.title);
            if (STUDIO_STATE.photos.length > beforeLen) addedAny = true;
          });
        }
      }
    }
  }

  await discoverFeaturedFolderPhotos();
  saveStudioData(true);

  if (showAlert) {
    alert(
      addedAny
        ? 'Synced collections & subfolders and loaded new photos!'
        : `Synced ${getCollections().length} collection(s) and their subfolders.`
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

  // Group files by folder / optional subfolder structure (e.g., portraits/linkedin-headshots/01.jpg or landscape/01.jpg)
  let processed = 0;
  let lastColId = null;

  imageFiles.forEach((file) => {
    const relPath = file.webkitRelativePath || '';
    const parts = relPath.split('/').filter(Boolean);
    let colName = 'landscape';
    let subName = '';

    if (parts.length >= 4 && parts[0].toLowerCase() === 'collections') {
      colName = parts[1];
      subName = parts[2];
    } else if (parts.length === 3) {
      if (parts[0].toLowerCase() === 'collections') {
        colName = parts[1];
      } else {
        colName = parts[0];
        subName = parts[1];
      }
    } else if (parts.length === 2) {
      colName = parts[0];
    }

    const col = ensureCollectionForFolder(colName);
    col.manual = true;
    lastColId = col.id;
    const subObj = subName ? ensureSubcollectionForFolder(col, subName) : null;

    const reader = new FileReader();
    reader.onload = () => {
      const cleanName = file.name.replace(/\/$/, '');
      const repoPath = subObj
        ? `assets/img/collections/${col.folderName || col.id}/${subObj.folderName}/${cleanName}`
        : `assets/img/collections/${col.folderName || col.id}/${cleanName}`;
      const dataUrl = String(reader.result || '');
      STUDIO_STATE.photos.push({
        id: `photo-${col.id}-${subObj ? subObj.id : 'root'}-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
        title: formatTitleFromFilename(cleanName),
        category: col.id,
        categoryLabel: col.title,
        subcategory: subObj ? subObj.id : '',
        subcategoryLabel: subObj ? subObj.title : '',
        src: dataUrl || repoPath,
        repoPath,
        featured: true,
        order: STUDIO_STATE.photos.length
      });
      processed += 1;
      if (processed === imageFiles.length) {
        saveStudioData(true);
        if (lastColId) openCollectionPhotos(lastColId);
        alert(`Imported ${processed} photo(s) into "${col.title}".`);
      }
    };
    reader.readAsDataURL(file);
  });

  event.target.value = '';
}

function loadStudioData() {
  const defaultCols = Array.isArray(window.DEFAULT_STUDIO_COLLECTIONS) ? window.DEFAULT_STUDIO_COLLECTIONS : [];
  const defaultPhotos = Array.isArray(window.PORTFOLIO_ITEMS) ? window.PORTFOLIO_ITEMS : [];

  try {
    const savedCols = JSON.parse(localStorage.getItem(STORAGE_KEYS.collections) || 'null');
    if (Array.isArray(savedCols)) {
      STUDIO_STATE.collections = savedCols
        .filter((c) => !LEGACY_PLACEHOLDER_IDS.has(c.id) || c.manual === true)
        .map((c, idx) => ({
          id: c.id || slugifyCategory(c.title),
          folderName: c.folderName || c.id || slugifyCategory(c.title),
          title: c.title || humanizeFolderTitle(c.id),
          subtitle: c.subtitle || 'Open collection & subfolders →',
          slotLabel: c.slotLabel || `Empty Photo Slot — ${c.id || slugifyCategory(c.title)}`,
          featured: c.featured !== false,
          manual: c.manual === true,
          subcollections: Array.isArray(c.subcollections)
            ? c.subcollections.map((s, sIdx) => ({
                id: s.id || slugifyCategory(s.title),
                folderName: s.folderName || s.id || slugifyCategory(s.title),
                title: s.title || humanizeFolderTitle(s.id),
                order: typeof s.order === 'number' ? s.order : sIdx
              }))
            : [],
          order: typeof c.order === 'number' ? c.order : idx
        }));
    } else {
      STUDIO_STATE.collections = [...defaultCols];
    }
  } catch (e) {
    STUDIO_STATE.collections = [...defaultCols];
  }

  try {
    const savedPhotos = JSON.parse(localStorage.getItem(STORAGE_KEYS.photos) || 'null');
    if (Array.isArray(savedPhotos)) {
      STUDIO_STATE.photos = savedPhotos
        .filter((p) => !LEGACY_PLACEHOLDER_IDS.has(p.category))
        .map((p, idx) => ({
          id: p.id || `photo-${idx}-${Date.now()}`,
          title: p.title || `Photo ${idx + 1}`,
          category: p.category || 'landscape',
          categoryLabel: p.categoryLabel || humanizeFolderTitle(p.category || 'landscape'),
          subcategory: p.subcategory || '',
          subcategoryLabel: p.subcategoryLabel || (p.subcategory ? humanizeFolderTitle(p.subcategory) : ''),
          src: p.src || '',
          featured: p.featured !== false,
          order: typeof p.order === 'number' ? p.order : idx
        }));
    } else {
      STUDIO_STATE.photos = [...defaultPhotos];
    }
  } catch (e) {
    STUDIO_STATE.photos = [...defaultPhotos];
  }

  try {
    const savedHero = JSON.parse(localStorage.getItem(STORAGE_KEYS.hero) || 'null');
    STUDIO_STATE.heroIds = Array.isArray(savedHero) ? savedHero : [];
  } catch (e) {
    STUDIO_STATE.heroIds = [];
  }

  seedFromManifestSync();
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
    const slimPhotos = STUDIO_STATE.photos.filter((p) => !String(p.src || '').startsWith('data:'));
    localStorage.setItem(STORAGE_KEYS.photos, JSON.stringify(slimPhotos));
  } catch (e) {}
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
  return found ? found.title : humanizeFolderTitle(categoryId);
}

function getCategories() {
  const seen = new Map();
  getCollections().forEach((c) => seen.set(c.id, c.title));
  getPhotos().forEach((p) => {
    if (!seen.has(p.category)) {
      seen.set(p.category, p.categoryLabel || getCollectionLabel(p.category));
    }
  });
  return [...seen].map(([id, label]) => ({ id, label }));
}

function getSubcategoriesForCollection(collectionId) {
  const col = STUDIO_STATE.collections.find((c) => c.id === collectionId);
  const seen = new Map();
  if (col && Array.isArray(col.subcollections)) {
    col.subcollections.forEach((s) => seen.set(s.id, s.title));
  }
  getPhotos()
    .filter((p) => p.category === collectionId && p.subcategory)
    .forEach((p) => {
      if (!seen.has(p.subcategory)) {
        seen.set(p.subcategory, p.subcategoryLabel || humanizeFolderTitle(p.subcategory));
      }
    });
  return [...seen].map(([id, label]) => ({ id, label }));
}

/* ---- Image loading helpers: thumbnails, fade-in, no flash of empty boxes ---- */
// assets/img/x/y.jpg  ->  assets/thumbs/x/y.jpg.jpg  (made by the "Update image index" GitHub Action)
function thumbSrc(src) {
  // Only use a thumbnail when the index says it really exists; otherwise use the original directly
  // (avoids a wasted 404 request on every photo).
  if (!src || !window.THUMB_SET || !/^assets\/img\//.test(src)) return src;
  let raw = src;
  try { raw = decodeURIComponent(src); } catch (e) {}
  return window.THUMB_SET.has(raw) ? src.replace(/^assets\/img\//, 'assets/thumbs/') + '.jpg' : src;
}

// If a thumbnail doesn't exist (yet), quietly fall back to the original file.
function thumbError(img) {
  if (!img) return;
  const orig = img.getAttribute('data-orig-src');
  if (orig && img.getAttribute('src') !== orig && !img.dataset.thumbFailed) {
    img.dataset.thumbFailed = '1';
    img.src = orig;
    return;
  }
  smartImgError(img);
}

function imgReveal(img) {
  img.classList.add('is-loaded');
  const slot = img.closest && img.closest('[data-hero-slot]');
  if (slot) slot.classList.remove('skeleton');
}

// Safety net: never leave a photo invisible if a load event is missed.
setTimeout(() => {
  document.querySelectorAll('.fade-img:not(.is-loaded)').forEach((el) => {
    if (el.complete) el.classList.add('is-loaded');
  });
}, 6000);

function renderHeroSlots() {
  const featuredFolder = Array.isArray(STUDIO_STATE.featuredFolderPhotos) ? STUDIO_STATE.featuredFolderPhotos : [];
  const photos = getPhotos();
  const pool = featuredFolder.length ? featuredFolder : photos;

  const slot1El = document.querySelector('[data-hero-slot="hero-1"]');
  const slot2El = document.querySelector('[data-hero-slot="hero-2"]');
  if (!slot1El || !slot2El) return;

  const chosen1 =
    (STUDIO_STATE.heroIds[0] && pool.find((p) => p.id === STUDIO_STATE.heroIds[0])) ||
    pool[0] ||
    null;

  const chosen2 =
    (STUDIO_STATE.heroIds[1] && pool.find((p) => p.id === STUDIO_STATE.heroIds[1])) ||
    pool.filter((p) => !chosen1 || p.id !== chosen1.id)[0] ||
    chosen1 ||
    null;

  const applySlot = (el, photo) => {
    if (!photo || !photo.src) return; // keep the clean skeleton until a photo exists
    const existing = el.querySelector('img.hero-dynamic-img');
    // Already showing this photo? Leave it alone so re-renders never cause a flash.
    if (existing && existing.getAttribute('data-orig-src') === photo.src) return;
    if (existing) existing.remove();

    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'eager';
    img.draggable = false;
    img.setAttribute('fetchpriority', 'high');
    img.className = 'hero-dynamic-img fade-img absolute inset-0 w-full h-full object-cover z-0';
    img.setAttribute('data-orig-src', photo.src);
    img.onload = () => imgReveal(img);
    img.onerror = () => thumbError(img);
    img.src = thumbSrc(photo.src);
    el.insertBefore(img, el.firstChild);
    if (img.complete && img.naturalWidth) imgReveal(img);
  };

  applySlot(slot1El, chosen1);
  applySlot(slot2El, chosen2);
}

function renderTabs() {
  const el = document.getElementById('album-tabs');
  if (!el) return;

  // Hide global category tabs when inside a dedicated collection view so the user only sees that collection
  if (STUDIO_STATE.workViewMode === 'collection-detail') {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }

  el.classList.remove('hidden');
  const photos = getPhotos();
  const tab = (id, label, count) => {
    const on = STUDIO_STATE.workViewMode === 'photos' && STUDIO_STATE.filter === id;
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

function renderSubcollectionTabs() {
  const subBar = document.getElementById('subcollection-tabs');
  if (!subBar) return;

  if (STUDIO_STATE.workViewMode !== 'collection-detail' || !STUDIO_STATE.activeCollectionId) {
    subBar.classList.add('hidden');
    subBar.innerHTML = '';
    return;
  }

  const colId = STUDIO_STATE.activeCollectionId;
  const colPhotos = getPhotos().filter((p) => p.category === colId);
  const subcats = getSubcategoriesForCollection(colId);

  subBar.classList.remove('hidden');
  subBar.classList.add('flex');

  const pill = (subId, label, count) => {
    const isActive = STUDIO_STATE.activeSubcategoryId === subId;
    return `<button type="button" onclick="filterSubcollection('${esc(subId)}')"
      class="px-4 py-2 rounded-full text-xs sm:text-sm font-display ${
        isActive
          ? 'font-bold bg-[#18241E] text-white shadow-xs'
          : 'font-medium bg-white text-[#55655C] hover:text-[#18241E] border border-[#DCE7E1]'
      } transition-all">${esc(label)} (${count})</button>`;
  };

  let html = pill('all', `All ${getCollectionLabel(colId)}`, colPhotos.length);
  subcats.forEach((sc) => {
    const count = colPhotos.filter((p) => p.subcategory === sc.id).length;
    html += pill(sc.id, sc.label, count);
  });

  subBar.innerHTML = html;
}

function backToAllCollections() {
  STUDIO_STATE.workViewMode = 'collections';
  STUDIO_STATE.activeCollectionId = null;
  STUDIO_STATE.activeSubcategoryId = 'all';
  STUDIO_STATE.filter = 'all';
  renderGallery();
}

function setWorkViewMode(mode) {
  if (mode === 'collections') {
    backToAllCollections();
    return;
  }
  STUDIO_STATE.workViewMode = 'photos';
  STUDIO_STATE.activeCollectionId = null;
  STUDIO_STATE.activeSubcategoryId = 'all';
  renderGallery();
}

function openCollectionPhotos(categoryId, subcategoryId = 'all') {
  if (!categoryId || categoryId === 'all') {
    setWorkViewMode('photos');
    return;
  }
  STUDIO_STATE.workViewMode = 'collection-detail';
  STUDIO_STATE.activeCollectionId = categoryId;
  STUDIO_STATE.activeSubcategoryId = subcategoryId || 'all';
  STUDIO_STATE.filter = categoryId;
  renderGallery();
}

function filterSubcollection(subcategoryId) {
  STUDIO_STATE.activeSubcategoryId = subcategoryId || 'all';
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

  if (!cols.length) {
    grid.innerHTML = '<p class="text-sm text-[#55655C] py-8">No collection folders found in assets/img/collections/.</p>';
    return;
  }

  grid.innerHTML = cols
    .map((col, idx) => {
      const matching = photos.filter((p) => p.category === col.id);
      const cover = matching.find((p) => p.featured !== false) || matching[0];
      const subcats = getSubcategoriesForCollection(col.id);
      const folderPath = `assets/img/collections/${col.folderName || col.id}/`;
      const subSummary = subcats.length
        ? subcats.map((s) => s.label).join(' • ')
        : 'Open collection photos →';

      return `
        <article onclick="openCollectionPhotos('${esc(col.id)}')"
          class="group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div class="relative h-52 w-full bg-[#F5F8F6] border-b border-[#DCE7E1] p-4 flex flex-col justify-between overflow-hidden">
            ${
              cover && cover.src
                ? `<img src="${esc(cover.src)}" alt="${esc(col.title)}" loading="lazy" onerror="handleImgError(this, '.col-slot-fallback')" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                   <div class="col-slot-fallback hidden absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
                     <span class="px-2.5 py-1 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-mono font-bold text-[#2D6A4F] uppercase">Collection 0${idx + 1}</span>
                     <span class="text-[11px] font-mono text-[#55655C] mt-2">${esc(folderPath)}</span>
                   </div>`
                : `<div class="absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
                     <span class="px-2.5 py-1 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-mono font-bold text-[#2D6A4F] uppercase">Collection 0${idx + 1}</span>
                     <span class="text-[11px] font-mono text-[#55655C] mt-2">${esc(folderPath)}</span>
                   </div>`
            }
            <div class="relative z-10 flex items-center justify-between gap-2">
              <span class="px-3 py-1 rounded-full bg-white/95 text-[#18241E] border border-[#DCE7E1] text-[11px] font-semibold">
                ${matching.length} ${matching.length === 1 ? 'Photo' : 'Photos'}
              </span>
              ${
                subcats.length
                  ? `<span class="px-2.5 py-1 rounded-full bg-[#18241E]/90 text-white text-[10px] font-bold tracking-wide">
                      ${subcats.length} ${subcats.length === 1 ? 'Subfolder' : 'Subfolders'}
                    </span>`
                  : ''
              }
            </div>
          </div>
          <div class="p-5 flex items-center justify-between gap-3 bg-white">
            <div class="min-w-0">
              <h3 class="font-display font-bold text-lg text-[#18241E] group-hover:text-[#2D6A4F] transition-colors truncate">${esc(col.title)}</h3>
              <p class="text-xs text-[#55655C] mt-1 truncate">${esc(subSummary)}</p>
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
  const modeSwitcher = document.getElementById('work-mode-switcher');
  const backBar = document.getElementById('collection-back-bar');
  const breadcrumbEl = document.getElementById('collection-breadcrumb-path');
  const titleEl = document.getElementById('active-album-title');
  const descEl = document.getElementById('active-album-desc');

  const isDetail = STUDIO_STATE.workViewMode === 'collection-detail' && Boolean(STUDIO_STATE.activeCollectionId);

  if (backBar) {
    if (isDetail) {
      backBar.classList.remove('hidden');
      backBar.classList.add('flex');
    } else {
      backBar.classList.add('hidden');
      backBar.classList.remove('flex');
    }
  }

  if (modeSwitcher) {
    if (isDetail) {
      modeSwitcher.classList.add('hidden');
    } else {
      modeSwitcher.classList.remove('hidden');
    }
  }

  if (colsBtn && photosBtn) {
    const isCols = STUDIO_STATE.workViewMode === 'collections';
    colsBtn.className = isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
    photosBtn.className = !isCols
      ? 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all'
      : 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
  }

  if (isDetail) {
    const colObj = STUDIO_STATE.collections.find((c) => c.id === STUDIO_STATE.activeCollectionId);
    const colTitle = colObj ? colObj.title : getCollectionLabel(STUDIO_STATE.activeCollectionId);
    const subcats = getSubcategoriesForCollection(STUDIO_STATE.activeCollectionId);
    const activeSub = subcats.find((s) => s.id === STUDIO_STATE.activeSubcategoryId);

    if (titleEl) {
      titleEl.textContent = activeSub ? `${colTitle} — ${activeSub.label}` : colTitle;
    }
    if (descEl) {
      descEl.textContent = subcats.length
        ? `Viewing ${colTitle}. Select a subfolder filter below to narrow down frames, or return to All Collections.`
        : `Viewing all frames inside ${colTitle}.`;
    }
    if (breadcrumbEl) {
      const folderBase = `assets/img/collections/${(colObj && colObj.folderName) || STUDIO_STATE.activeCollectionId}/`;
      breadcrumbEl.textContent = activeSub ? `${folderBase}${activeSub.id}/` : folderBase;
    }
  } else if (STUDIO_STATE.workViewMode === 'collections') {
    if (titleEl) titleEl.textContent = 'Collections';
    if (descEl) {
      descEl.textContent =
        'Select a collection like Portraits or Landscape to open its dedicated view and subfolders, or switch to Photos to browse everything.';
    }
    if (breadcrumbEl) breadcrumbEl.textContent = '';
  } else {
    const cat = getCategories().find((c) => c.id === STUDIO_STATE.filter);
    if (titleEl) titleEl.textContent = cat ? cat.label : 'All Photos';
    if (descEl) descEl.textContent = 'Browse individual frames across your studio archive.';
    if (breadcrumbEl) breadcrumbEl.textContent = '';
  }

  renderCollectionsOverviewGrid();
  renderSubcollectionTabs();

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

  if (isDetail) {
    let scoped = photos.filter((p) => p.category === STUDIO_STATE.activeCollectionId);
    if (STUDIO_STATE.activeSubcategoryId === '__general__') {
      scoped = scoped.filter((p) => !p.subcategory);
    } else if (STUDIO_STATE.activeSubcategoryId && STUDIO_STATE.activeSubcategoryId !== 'all') {
      scoped = scoped.filter((p) => p.subcategory === STUDIO_STATE.activeSubcategoryId);
    }
    STUDIO_STATE.visible = scoped;
  } else {
    STUDIO_STATE.visible =
      STUDIO_STATE.filter === 'all' ? photos : photos.filter((p) => p.category === STUDIO_STATE.filter);
  }

  if (!STUDIO_STATE.visible.length) {
    if (isDetail) {
      const colId = STUDIO_STATE.activeCollectionId;
      const subId = STUDIO_STATE.activeSubcategoryId;
      const pathHint =
        subId && subId !== 'all' && subId !== '__general__'
          ? `assets/img/collections/${colId}/${subId}/`
          : `assets/img/collections/${colId}/`;
      grid.innerHTML = `<p class="text-[#55655C] text-sm py-12">No photos in this section yet — upload images to <code class="font-mono text-[#18241E]">${esc(pathHint)}</code>.</p>`;
    } else {
      const activeLabel = STUDIO_STATE.filter === 'all' ? 'All Photos' : getCollectionLabel(STUDIO_STATE.filter);
      const activeFolder = STUDIO_STATE.filter === 'all' ? 'landscape' : STUDIO_STATE.filter;
      grid.innerHTML = `<p class="text-[#55655C] text-sm py-12">No photos in ${esc(activeLabel)} yet — place images in assets/img/collections/${esc(activeFolder)}/.</p>`;
    }
  } else {
    grid.innerHTML = STUDIO_STATE.visible
      .map((p, i) => {
        const badge = p.subcategory
          ? `${p.categoryLabel || getCollectionLabel(p.category)} • ${p.subcategoryLabel || getSubcollectionLabel(p.category, p.subcategory)}`
          : p.categoryLabel || getCollectionLabel(p.category);
        return `
      <figure class="masonry-item group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1]" onclick="openLightbox(${i})">
        <img src="${esc(p.src)}" alt="${esc(p.title)}" data-orig-src="${esc(p.src)}" onerror="smartImgError(this)" loading="lazy" class="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.02]" />
        <figcaption class="p-4 bg-white">
          <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">${esc(badge)}</span>
          <p class="font-display font-bold text-sm text-[#18241E] mt-0.5">${esc(p.title)}</p>
        </figcaption>
      </figure>`;
      })
      .join('');
  }
  renderTabs();
}

function filterAlbum(id) {
  STUDIO_STATE.workViewMode = 'photos';
  STUDIO_STATE.activeCollectionId = null;
  STUDIO_STATE.activeSubcategoryId = 'all';
  STUDIO_STATE.filter = id || 'all';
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
    openCollectionPhotos(categoryId, 'all');
  }, 60);
}

function renderFeaturedAlbums() {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const photos = getPhotos();
  const featuredCols = getFeaturedCollections();

  if (!featuredCols.length) {
    scroller.className = 'flex flex-wrap justify-center items-center gap-6 pb-4';
    scroller.innerHTML =
      '<p class="text-sm text-[#55655C] py-6 text-center">No featured collections active yet — add collection folders inside assets/img/collections/.</p>';
    return;
  }

  const colCount = featuredCols.length;
  const dynamicGapClass =
    colCount <= 1 ? 'gap-0' :
    colCount === 2 ? 'gap-8 sm:gap-10' :
    colCount === 3 ? 'gap-6 lg:gap-8' :
    colCount === 4 ? 'gap-5 lg:gap-6' :
    'gap-4 lg:gap-5';

  scroller.className = `flex flex-wrap justify-center items-stretch ${dynamicGapClass} pb-4 mx-auto`;

  scroller.innerHTML = featuredCols.map((card, idx) => {
    const matching = photos.filter((p) => p.category === card.id);
    const subcats = getSubcategoriesForCollection(card.id);
    const countLabel = `Album 0${idx + 1} • ${matching.length} ${matching.length === 1 ? 'Photo' : 'Photos'}`;
    const coverPhoto = matching.find((p) => p.featured !== false) || matching[0];
    const slotText = card.slotLabel || `Empty Photo Slot — ${card.id}`;
    const subDesc = subcats.length
      ? `${subcats.map((s) => s.label).join(' • ')}`
      : (card.subtitle || 'Open collection photos →');

    return `
      <article onclick="openFeaturedAlbum('${esc(card.id)}')"
        class="collection-card shrink-0 w-72 sm:w-80 lg:w-[290px] h-[356px] group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between">
        <div class="relative h-56 w-full shrink-0 bg-[#F5F8F6] border-b border-[#DCE7E1] flex flex-col justify-between p-4 overflow-hidden">
          ${
            coverPhoto && coverPhoto.src
              ? `<img src="${esc(coverPhoto.src)}" alt="${esc(card.title)}" loading="lazy" onerror="handleImgError(this, '.feat-slot-fallback')" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                 <div class="feat-slot-fallback hidden absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
                   <span class="px-2.5 py-1 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-mono font-bold text-[#2D6A4F] uppercase">Frame Slot 0${idx + 1}</span>
                   <span class="text-[11px] font-mono text-[#55655C] mt-2 line-clamp-1">${esc(slotText)}</span>
                 </div>`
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
            <p class="text-xs text-[#55655C] mt-1 truncate">${esc(subDesc)}</p>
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
    return folderPhotos.length ? folderPhotos : studioPhotos;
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
  const CARD = 'ribbon-frame shrink-0 w-[22rem] sm:w-[28rem] lg:w-[34rem] h-[308px] rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] flex flex-col';

  // Nothing yet: plain quiet placeholders (no labels), replaced as soon as photos are found.
  if (!photos.length) {
    track.innerHTML = Array.from({ length: 6 }, () => `<div class="${CARD}" aria-hidden="true"></div>`).join('');
    return;
  }

  const featuredPhotos = photos.filter((p) => p.featured !== false);
  const nonFeatured = photos.filter((p) => p.featured === false);
  const orderedPhotos = [...featuredPhotos, ...nonFeatured];

  // Make sure one pass is at least 6 cards wide. The scroll engine adds the loop copies itself.
  const repeats = Math.max(1, Math.ceil(6 / Math.max(1, orderedPhotos.length)));
  const cards = [];
  let cardIndex = 0;
  for (let r = 0; r < repeats; r++) {
    orderedPhotos.forEach((p) => {
      const priority = cardIndex++ < 3 ? 'fetchpriority="high"' : '';
      const fileTitle = p.title || formatTitleFromFilename(p.src);
      cards.push(`
      <div class="${CARD} cursor-pointer" onclick="openLightboxById('${esc(p.id)}')">
        <div class="relative flex-1 min-h-0 w-full overflow-hidden bg-[#EBF2EE]">
          <img src="${esc(thumbSrc(p.src))}" alt="${esc(fileTitle)}" data-orig-src="${esc(p.src)}" decoding="async" ${priority} draggable="false"
            onload="this.classList.add('is-loaded')" onerror="thumbError(this)"
            class="fade-img block w-full h-full object-cover select-none" />
        </div>
        <div class="px-4 py-2.5 bg-white border-t border-[#DCE7E1] shrink-0">
          <p class="font-display font-bold text-xs sm:text-sm text-[#18241E] truncate">${esc(fileTitle)}</p>
        </div>
      </div>`);
    });
  }

  track.innerHTML = cards.join('');
}

function renderAllDynamicViews() {
  renderHeroSlots();
  renderRibbon();
  renderFeaturedAlbums();
  renderGallery();
  populateStudioManager();
}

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
  STUDIO_STATE.scrollerSourceFilter = val || 'folder';
  renderRibbon();
  populateStudioManager();
}

function getCollectionFolderPath(categoryId, subcategoryId = '') {
  const cleanId = slugifyCategory(categoryId || 'landscape');
  const cleanSub = subcategoryId ? slugifyCategory(subcategoryId) : '';
  return cleanSub
    ? `assets/img/collections/${cleanId}/${cleanSub}/`
    : `assets/img/collections/${cleanId}/`;
}

function syncSubcollectionOptionsForPhotoForm() {
  const colEl = document.getElementById('mgr-photo-collection');
  const subEl = document.getElementById('mgr-photo-subcollection');
  if (!colEl || !subEl) return;

  const colId = colEl.value || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'landscape';
  const prevSub = subEl.value;
  const subcats = getSubcategoriesForCollection(colId);

  subEl.innerHTML =
    `<option value="">All / Main Category</option>` +
    subcats.map((s) => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');

  if (prevSub && subcats.some((s) => s.id === prevSub)) {
    subEl.value = prevSub;
  }
}

function syncCollectionFolderHint() {
  const colEl = document.getElementById('mgr-photo-collection');
  const subEl = document.getElementById('mgr-photo-subcollection');
  const pathEl = document.getElementById('mgr-collection-folder-path');
  const colId = (colEl && colEl.value) || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'landscape';
  const subId = (subEl && subEl.value) || '';
  if (pathEl) {
    pathEl.textContent = getCollectionFolderPath(colId, subId);
  }
}

function useCollectionFolderPath() {
  const colEl = document.getElementById('mgr-photo-collection');
  const subEl = document.getElementById('mgr-photo-subcollection');
  const urlEl = document.getElementById('mgr-photo-url');
  const titleEl = document.getElementById('mgr-photo-title');
  const colId = (colEl && colEl.value) || (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'landscape';
  const subId = (subEl && subEl.value) || '';
  const baseFolder = getCollectionFolderPath(colId, subId);
  const rawSlug = slugifyCategory((titleEl && titleEl.value) || 'photo-01');
  if (urlEl) {
    urlEl.value = `${baseFolder}${rawSlug}.jpg`;
    urlEl.focus();
  }
}

function populateStudioManager() {
  const cols = getCollections();
  const photos = getPhotos();

  const subParentSelect = document.getElementById('mgr-subcol-parent');
  if (subParentSelect) {
    const prevParent = subParentSelect.value;
    subParentSelect.innerHTML = cols
      .map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`)
      .join('');
    if (prevParent && cols.some((c) => c.id === prevParent)) {
      subParentSelect.value = prevParent;
    }
  }

  const photoColSelect = document.getElementById('mgr-photo-collection');
  const photoSubSelect = document.getElementById('mgr-photo-subcollection');
  if (photoColSelect) {
    const currentVal = photoColSelect.value;
    photoColSelect.innerHTML = cols
      .map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`)
      .join('');
    if (currentVal && cols.some((c) => c.id === currentVal)) {
      photoColSelect.value = currentVal;
    }
    photoColSelect.onchange = () => {
      syncSubcollectionOptionsForPhotoForm();
      syncCollectionFolderHint();
    };
    if (photoSubSelect) {
      photoSubSelect.onchange = syncCollectionFolderHint;
    }
    syncSubcollectionOptionsForPhotoForm();
    syncCollectionFolderHint();
  }

  const scrollerSrcSelect = document.getElementById('mgr-scroller-source');
  if (scrollerSrcSelect) {
    const folderCount = (STUDIO_STATE.scrollerFolderPhotos || []).length;
    const allCount = folderCount + photos.length;
    scrollerSrcSelect.innerHTML =
      `<option value="folder">Scroller Folder: assets/img/scroller/ (${folderCount})</option>` +
      `<option value="all">All Scroller + Gallery Photos (${allCount})</option>` +
      cols.map((c) => `<option value="${esc(c.id)}">Collection: ${esc(c.title)} (${photos.filter((p) => p.category === c.id).length})</option>`).join('');
    scrollerSrcSelect.value = STUDIO_STATE.scrollerSourceFilter || 'folder';
  }

  const colListEl = document.getElementById('mgr-collections-list');
  if (colListEl) {
    colListEl.innerHTML = cols
      .map((c, idx) => {
        const count = photos.filter((p) => p.category === c.id).length;
        const subcats = getSubcategoriesForCollection(c.id);
        const subBadges = subcats.length
          ? `<div class="flex flex-wrap items-center gap-1.5 mt-2">
              ${subcats
                .map(
                  (s) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#DCE7E1] text-[10px] font-medium text-[#18241E]">
                    ${esc(s.label)}
                    <button type="button" onclick="deleteSubcollection('${esc(c.id)}', '${esc(s.id)}')" class="text-[#55655C] hover:text-[#18241E] font-bold ml-0.5" title="Remove subfolder">×</button>
                  </span>`
                )
                .join('')}
            </div>`
          : '';

        return `
          <div class="p-3 rounded-2xl bg-[#F5F8F6] border border-[#DCE7E1]">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="min-w-0 flex-1">
                <p class="font-display font-bold text-xs sm:text-sm text-[#18241E] truncate">${esc(c.title)} <span class="text-[#55655C] font-normal">(${count})</span></p>
                <p class="text-[11px] text-[#55655C] truncate">${esc(c.title)}${subcats.length ? ' • ' + subcats.map(s => s.label).join(', ') : ''}</p>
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
            ${subBadges}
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
        .map((p, idx) => {
          const locLabel = p.subcategory
            ? `${getCollectionLabel(p.category)} → ${p.subcategoryLabel || getSubcollectionLabel(p.category, p.subcategory)}`
            : getCollectionLabel(p.category);
          return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F5F8F6] border border-[#DCE7E1]">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <img src="${esc(p.src)}" alt="${esc(p.title)}" class="w-11 h-11 rounded-xl object-cover border border-[#DCE7E1] shrink-0 bg-white" />
              <div class="min-w-0">
                <p class="font-display font-bold text-xs text-[#18241E] truncate">${esc(p.title)}</p>
                <p class="text-[11px] text-[#2D6A4F] font-semibold truncate">${esc(locLabel)}</p>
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
        `;
        })
        .join('');
    }
  }
}

function handleAddCollection(e) {
  e.preventDefault();
  const titleInput = document.getElementById('mgr-new-col-title');
  const subInput = document.getElementById('mgr-new-col-sub');
  const subfoldersInput = document.getElementById('mgr-new-col-subfolders');
  const title = ((titleInput && titleInput.value) || '').trim();
  if (!title) return;

  const baseId = slugifyCategory(title);
  let id = baseId;
  let n = 2;
  while (STUDIO_STATE.collections.some((c) => c.id === id)) {
    id = `${baseId}-${n++}`;
  }

  const rawSubs = ((subfoldersInput && subfoldersInput.value) || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const subcollections = rawSubs.map((sName, sIdx) => ({
    id: slugifyCategory(sName),
    folderName: slugifyCategory(sName),
    title: humanizeFolderTitle(sName),
    order: sIdx
  }));

  STUDIO_STATE.collections.push({
    id,
    folderName: id,
    title,
    subtitle: (subInput && subInput.value.trim()) || 'Open collection & subfolders →',
    slotLabel: `Empty Photo Slot — ${id}`,
    featured: true,
    manual: true,
    subcollections,
    order: STUDIO_STATE.collections.length
  });

  if (titleInput) titleInput.value = '';
  if (subInput) subInput.value = '';
  if (subfoldersInput) subfoldersInput.value = '';
  saveStudioData(true);
}

function handleAddSubcollection(e) {
  e.preventDefault();
  const parentEl = document.getElementById('mgr-subcol-parent');
  const nameEl = document.getElementById('mgr-subcol-name');
  const colId = parentEl && parentEl.value;
  const rawName = (nameEl && nameEl.value || '').trim();
  if (!colId || !rawName) return;

  const col = STUDIO_STATE.collections.find((c) => c.id === colId);
  if (!col) return;
  col.manual = true;
  ensureSubcollectionForFolder(col, slugifyCategory(rawName), rawName);

  if (nameEl) nameEl.value = '';
  saveStudioData(true);
}

function deleteSubcollection(collectionId, subId) {
  const col = STUDIO_STATE.collections.find((c) => c.id === collectionId);
  if (!col || !Array.isArray(col.subcollections)) return;
  col.subcollections = col.subcollections.filter((s) => s.id !== subId);
  STUDIO_STATE.photos.forEach((p) => {
    if (p.category === collectionId && p.subcategory === subId) {
      p.subcategory = '';
      p.subcategoryLabel = '';
    }
  });
  if (STUDIO_STATE.activeCollectionId === collectionId && STUDIO_STATE.activeSubcategoryId === subId) {
    STUDIO_STATE.activeSubcategoryId = 'all';
  }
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
      p.subcategory = '';
      p.subcategoryLabel = '';
    }
  });
  if (STUDIO_STATE.activeCollectionId === id) {
    backToAllCollections();
  }
  if (STUDIO_STATE.filter === id) STUDIO_STATE.filter = 'all';
  saveStudioData(true);
}

function handleAddPhoto(e) {
  e.preventDefault();
  const titleEl = document.getElementById('mgr-photo-title');
  const colEl = document.getElementById('mgr-photo-collection');
  const subEl = document.getElementById('mgr-photo-subcollection');
  const urlEl = document.getElementById('mgr-photo-url');
  const fileEl = document.getElementById('mgr-photo-file');
  const featEl = document.getElementById('mgr-photo-featured');

  const category = colEl ? colEl.value : (STUDIO_STATE.collections[0] && STUDIO_STATE.collections[0].id) || 'landscape';
  const categoryLabel = getCollectionLabel(category);
  const subcategory = (subEl && subEl.value) || '';
  const subcategoryLabel = subcategory ? getSubcollectionLabel(category, subcategory) : '';
  const title = (titleEl && titleEl.value.trim()) || 'Studio Frame';
  const featured = featEl ? featEl.checked : true;
  const manualSrc = urlEl ? urlEl.value.trim() : '';
  const file = fileEl && fileEl.files && fileEl.files[0];

  const commitPhoto = (srcVal) => {
    if (!srcVal) {
      alert('Please choose an image file or enter an image URL/path.');
      return;
    }
    const newPhoto = {
      id: `photo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      category,
      categoryLabel,
      subcategory,
      subcategoryLabel,
      src: srcVal,
      featured,
      order: STUDIO_STATE.photos.length
    };
    STUDIO_STATE.photos.push(newPhoto);
    if (titleEl) titleEl.value = '';
    if (urlEl) urlEl.value = '';
    if (fileEl) fileEl.value = '';
    try {
      saveStudioData(true);
    } catch (err) {
      renderAllDynamicViews();
    }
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
          folderName: c.folderName || c.id || slugifyCategory(c.title),
          title: c.title || humanizeFolderTitle(c.id),
          subtitle: c.subtitle || 'Open collection & subfolders →',
          slotLabel: c.slotLabel || `Empty Photo Slot — ${c.id || slugifyCategory(c.title)}`,
          featured: c.featured !== false,
          subcollections: Array.isArray(c.subcollections) ? c.subcollections : [],
          order: typeof c.order === 'number' ? c.order : idx
        }));
      }
      if (Array.isArray(parsed.photos)) {
        STUDIO_STATE.photos = parsed.photos.map((p, idx) => ({
          id: p.id || `photo-${idx}-${Date.now()}`,
          title: p.title || `Frame ${idx + 1}`,
          category: p.category || 'landscape',
          categoryLabel: p.categoryLabel || '',
          subcategory: p.subcategory || '',
          subcategoryLabel: p.subcategoryLabel || '',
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
  const metaLabel = p.subcategory
    ? `${p.categoryLabel || getCollectionLabel(p.category)} • ${p.subcategoryLabel || getSubcollectionLabel(p.category, p.subcategory)}`
    : (p.categoryLabel || getCollectionLabel(p.category));
  document.getElementById('lightbox-meta').textContent = metaLabel;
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