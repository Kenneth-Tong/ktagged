const STORAGE_KEYS = {
  collections: 'ktagged_dynamic_collections_v5',
  photos: 'ktagged_dynamic_photos_v5',
  hero: 'ktagged_dynamic_hero_v5'
};

const STUDIO_STATE = {
  collections: [],
  photos: [],
  heroIds: [],
  featuredFolderPhotos: [],
  scrollerFolderPhotos: [],
  scrollerSourceFilter: 'folder',
  inquiries: [],
  workViewMode: 'collections',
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

/* Running on your own computer (python -m http.server, etc.)? Then the folders on disk are the
   source of truth. Online (GitHub Pages) the site reads the repo it is hosted from. */
const IS_LOCAL_HOST = window.location.protocol !== 'file:' &&
  /^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)|\.local$/i.test(window.location.hostname || '');
window.IS_LOCAL_HOST = IS_LOCAL_HOST;

/* Short hash of a whole string (used for unique photo ids). */
function hashStr(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function getImgFallbackCandidates(src) {
  if (!src || src.startsWith('data:') || src.startsWith('http')) return [];
  const clean = src.replace(/^\/+/, '');
  let decodedClean = clean;
  try { decodedClean = decodeURIComponent(clean); } catch (e) {}
  const basePath = (window.location.pathname || '/').replace(/[^/]*$/, '');
  const candidates = [];

  const pushVariant = (v) => {
    if (!v) return;
    candidates.push(v);
    if (!v.startsWith('/')) candidates.push('/' + v);
    if (basePath && basePath !== '/') {
      candidates.push((basePath + v).replace(/\/+/g, '/'));
    }
  };

  pushVariant(clean);
  if (decodedClean !== clean) pushVariant(decodedClean);

  const altRoots = [];
  if (clean.startsWith('assets/img/')) {
    altRoots.push(clean.replace(/^assets\/img\//, 'img/'));
  } else if (clean.startsWith('img/')) {
    altRoots.push(clean.replace(/^img\//, 'assets/img/'));
  }
  altRoots.forEach((r) => pushVariant(r));

  [clean, ...altRoots].forEach((variant) => {
    if (/\.jpeg$/i.test(variant)) {
      pushVariant(variant.replace(/\.jpeg$/i, '.jpg'));
      pushVariant(variant.replace(/\.jpeg$/i, '.JPG'));
      pushVariant(variant.replace(/\.jpeg$/i, '.JPEG'));
    } else if (/\.jpg$/i.test(variant)) {
      pushVariant(variant.replace(/\.jpg$/i, '.jpeg'));
      pushVariant(variant.replace(/\.jpg$/i, '.JPG'));
    }
  });

  // Also try GitHub raw URL fallback if hosted on GitHub Pages and local path is still propagating
  const gh = _resolvedGitHubRepo || detectGitHubRepoInfo();
  if (gh && gh.repo && gh.branch) {
    const repoPath = decodedClean.startsWith('assets/') ? decodedClean : `assets/${decodedClean}`;
    candidates.push(`https://raw.githubusercontent.com/${gh.repo}/${encodeURIComponent(gh.branch)}/${encodeURI(repoPath)}`);
    if (decodedClean !== repoPath) {
      candidates.push(`https://raw.githubusercontent.com/${gh.repo}/${encodeURIComponent(gh.branch)}/${encodeURI(decodedClean)}`);
    }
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
  if (cleanFile.startsWith('http') || cleanFile.startsWith('/') || cleanFile.startsWith('assets/') || cleanFile.startsWith('img/')) {
    return cleanFile;
  }
  const encodedParts = cleanFile.split('/').map((part) => encodeURIComponent(part)).join('/');
  return `${cleanFolder}/${encodedParts}`;
}

function getCandidateGitHubRepos() {
  const manifest = window.COLLECTIONS_MANIFEST || {};
  const branch = manifest.githubBranch || 'main';
  const candidates = [];
  const pushRepo = (r) => {
    const clean = String(r || '').trim().replace(/^\/+|\/+$/g, '');
    if (clean && clean.includes('/') && !candidates.some((c) => c.repo === clean)) {
      candidates.push({ repo: clean, branch });
    }
  };

  // 1) The repo this page is actually hosted from (so we never read a different/older repo)
  const host = (window.location.hostname || '').toLowerCase();
  if (host.endsWith('.github.io')) {
    const owner = host.replace(/\.github\.io$/, '');
    const first = (window.location.pathname || '/').split('/').filter(Boolean)[0];
    if (first && !first.includes('.')) pushRepo(`${owner}/${first}`);   // project site: owner.github.io/repo/
    pushRepo(`${owner}/${owner}.github.io`);                            // user site: owner.github.io
  }

  // 2) Then whatever the manifest says
  if (manifest.githubRepo) pushRepo(manifest.githubRepo);

  // Scan page links for any github.com/<owner>/<repo> reference
  try {
    document.querySelectorAll('a[href*="github.com/"]').forEach((a) => {
      const m = (a.getAttribute('href') || '').match(/github\.com\/([^/]+)\/([^/?#]+)/i);
      if (m) pushRepo(`${m[1]}/${m[2].replace(/\.git$/, '')}`);
    });
  } catch (e) {}

  pushRepo('kenneth-tong/ktagged');
  pushRepo('kenneth-tong/kenneth-tong.github.io');
  return candidates;
}

function detectGitHubRepoInfo() {
  const list = getCandidateGitHubRepos();
  return list[0] || null;
}

let _resolvedGitHubRepo = null;
let _cachedGitHubTree = null;
let _treePromise = null;
let _useLiveListing = false;
let _treeDone = false;
const _apiLog = [];

async function _loadImageTree() {
  // Load dims for thumbnails in background/parallel without blocking live tree
  const dimsPromise = (async () => {
    for (const indexUrl of ['assets/img-index.json', 'img-index.json']) {
      try {
        const idxRes = await fetch(`${indexUrl}?_cb=${Date.now()}`, { cache: 'no-store' });
        if (idxRes.ok) {
          const idxData = await idxRes.json();
          if (idxData && idxData.dims) {
            window.THUMB_SET = new Set(Object.keys(idxData.dims));
          }
          return idxData;
        }
      } catch (e) {}
    }
    return null;
  })();

  // 0. Local preview: read the real folders on disk (directory listing) instead of GitHub
  if (IS_LOCAL_HOST) {
    try {
      const probe = await fetch('assets/img/collections/', { cache: 'no-store' });
      if (probe.ok && /<a\s/i.test(await probe.text())) {
        _useLiveListing = true;
        console.info('[ktagged] image list: live local folders');
        await dimsPromise;
        return null; // null = "use listDirectoryEntries live"
      }
    } catch (e) {}
  }

  // 0b. Index written by the "Update photo index" GitHub Action: always matches the deployed photos
  const generatedIdx = await dimsPromise;
  if (!IS_LOCAL_HOST && generatedIdx && generatedIdx.generator && Array.isArray(generatedIdx.files) && generatedIdx.files.length) {
    _cachedGitHubTree = generatedIdx.files.map((path) => ({ path, type: 'blob' }));
    window.__IMG_SOURCE = `img-index.json built by GitHub Action at ${generatedIdx.generated} (${generatedIdx.files.length} photos)`;
    console.info('[ktagged] image list:', window.__IMG_SOURCE);
    return _cachedGitHubTree;
  }

  // 1. Try candidate GitHub repos via Git Tree API (finds every new subfolder & swapped file immediately)
  const candidates = IS_LOCAL_HOST ? [] : getCandidateGitHubRepos();
  for (const gh of candidates) {
    for (const br of [...new Set([gh.branch, 'main', 'master'])]) {
      if (!br) continue;
      try {
        const treeUrl = `https://api.github.com/repos/${gh.repo}/git/trees/${encodeURIComponent(br)}?recursive=1&_cb=${Date.now()}`;
        const res = await fetch(treeUrl, {
          headers: { Accept: 'application/vnd.github+json' }
        });
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.tree) && data.tree.some((n) => n && n.path && n.path.includes('/collections/'))) {
            _resolvedGitHubRepo = { repo: gh.repo, branch: br };
            _cachedGitHubTree = data.tree;
            window.__IMG_SOURCE = `GitHub API, repo ${gh.repo} @ ${br} (${data.tree.length} entries)`;
            console.info('[ktagged] image list:', window.__IMG_SOURCE);
            await dimsPromise;
            return _cachedGitHubTree;
          }
        } else {
          _apiLog.push(`${gh.repo}@${br}: HTTP ${res.status}`);
        }
      } catch (e) {
        _apiLog.push(`${gh.repo}@${br}: ${e && e.message ? e.message : 'failed'}`);
      }
    }
  }

  // 2. Fallback to img-index.json if GitHub API is unreachable or rate-limited
  const idxData = await dimsPromise;
  if (idxData && Array.isArray(idxData.files) && idxData.files.length) {
    _cachedGitHubTree = idxData.files.map((path) => ({ path, type: 'blob' }));
    window.__IMG_SOURCE = `OLD img-index.json fallback (${idxData.files.length} files) - GitHub API failed: ${_apiLog.join('; ') || 'no answer'}`;
    console.info('[ktagged] image list:', window.__IMG_SOURCE);
    return _cachedGitHubTree;
  }

  window.__IMG_SOURCE = `NONE - GitHub API failed: ${_apiLog.join('; ') || 'no answer'}`;
  return null;
}

function fetchGitHubImgTree() {
  if (_useLiveListing) return Promise.resolve(null);
  if (_cachedGitHubTree) return Promise.resolve(_cachedGitHubTree);
  if (_treeDone) return Promise.resolve(null);
  if (!_treePromise) {
    _treePromise = _loadImageTree().then((t) => { _treeDone = true; return t; });
  }
  return _treePromise;
}

fetchGitHubImgTree();

async function listDirectoryEntries(dirUrl) {
  const cleanPath = String(dirUrl || '').replace(/^\/+|\/+$/g, '');
  const dirs = [];
  const files = [];
  const seenDirs = new Set();
  const seenFiles = new Set();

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
    if (dirs.length || files.length) {
      return { dirs, files, source: 'github-tree' };
    }
  }

  const gh = _resolvedGitHubRepo || detectGitHubRepoInfo();
  if (!IS_LOCAL_HOST && gh && gh.repo) {
    try {
      const apiUrl = `https://api.github.com/repos/${gh.repo}/contents/${encodeURI(cleanPath)}?ref=${encodeURIComponent(gh.branch)}&_cb=${Date.now()}`;
      const res = await fetch(apiUrl, {
        headers: { Accept: 'application/vnd.github+json' }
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
    (p) => p.category === col.id && String(p.src).toLowerCase() === String(src).toLowerCase() && (p.subcategory || '') === (subcategoryId || '')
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
      id: `scroller-file-${hashStr(src)}`,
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

  const listing = await listDirectoryEntries(folder);

  // When live folders (1, 2, 3, 4...) exist, use live folder order first so swapping files between 3 and 4 immediately updates order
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

  const sortedRootFiles = [...(listing.files || [])].sort((a, b) =>
    String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
  );
  sortedRootFiles.forEach((f, rIdx) => {
    addFile(f, 1000000 + rIdx);
  });

  if (!discovered.length) {
    manifestFiles.forEach((f, i) => addFile(f, i));
  }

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
    // Rebuild folder-sourced photos fresh so moved/renamed files & new subfolders never stay stale
    STUDIO_STATE.photos = STUDIO_STATE.photos.filter((p) => String(p.src || '').startsWith('data:'));
  }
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

function thumbSrc(src) {
  if (!src || !window.THUMB_SET || !/^(?:assets\/)?img\//.test(src)) return src;
  let raw = src;
  try { raw = decodeURIComponent(src); } catch (e) {}
  return window.THUMB_SET.has(raw) ? src.replace(/^(?:assets\/)?img\//, 'assets/thumbs/') + '.jpg' : src;
}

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
    if (!photo || !photo.src) return;
    const existing = el.querySelector('img.hero-dynamic-img');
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

function nudgeFeaturedSlider(dir) {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const step = 314;
  scroller.scrollBy({ left: dir * step, behavior: 'smooth' });
}

function openFeaturedAlbum(categoryId) {
  switchPage('work');
  setTimeout(() => {
    if (typeof window.openCollectionPhotos === 'function') {
      window.openCollectionPhotos(categoryId, 'all');
    }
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
      '<p class="text-sm text-[#55655C] py-6 text-center">No featured collections active yet — add collection folders inside collections/.</p>';
    return;
  }

  const colCount = featuredCols.length;
  const dynamicGapClass =
    colCount <= 1 ? 'gap-0' :
    colCount === 2 ? 'gap-8 sm:gap-10' :
    colCount === 3 ? 'gap-6 lg:gap-8' :
    colCount === 4 ? 'gap-5 lg:gap-6' :
    'gap-4 lg:gap-5';

  // Phones: one swipeable row. sm and up: exactly the same wrapped, centered layout as before.
  scroller.className = `flex flex-nowrap overflow-x-auto snap-x snap-mandatory scroll-smooth scroll-pl-4 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-auto sm:px-0 sm:scroll-pl-0 sm:flex-wrap sm:overflow-visible sm:justify-center items-stretch ${dynamicGapClass} pb-4`;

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
        class="collection-card shrink-0 grow-0 basis-[72%] snap-start sm:flex-1 sm:basis-[300px] sm:min-w-[300px] sm:max-w-[400px] group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between">
        <div class="relative aspect-[4/5] sm:aspect-[5/6] w-full shrink-0 bg-[#F5F8F6] border-b border-[#DCE7E1] flex flex-col justify-between p-4 overflow-hidden">
          ${
            coverPhoto && coverPhoto.src
              ? `<img src="${esc(coverPhoto.src)}" alt="${esc(card.title)}" data-orig-src="${esc(coverPhoto.src)}" loading="lazy" onerror="smartImgError(this, '.feat-slot-fallback')" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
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
        <div class="px-4 py-3 sm:px-5 sm:py-4 bg-white flex items-center justify-between gap-3">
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

  if (!photos.length) {
    track.innerHTML = Array.from({ length: 6 }, () => `<div class="${CARD}" aria-hidden="true"></div>`).join('');
    return;
  }

  const featuredPhotos = photos.filter((p) => p.featured !== false);
  const nonFeatured = photos.filter((p) => p.featured === false);
  const orderedPhotos = [...featuredPhotos, ...nonFeatured];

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

function populateStudioManager() {}

function renderAllDynamicViews() {
  renderHeroSlots();
  renderRibbon();
  renderFeaturedAlbums();
  if (typeof window.renderGallery === 'function') {
    window.renderGallery();
  }
  populateStudioManager();
}

let lightboxIndex = 0;
function showLightbox() {
  const list = (STUDIO_STATE.visible && STUDIO_STATE.visible.length)
    ? STUDIO_STATE.visible
    : [...(STUDIO_STATE.scrollerFolderPhotos || []), ...getPhotos()];
  const p = list[lightboxIndex];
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
  const list = (STUDIO_STATE.visible && STUDIO_STATE.visible.length)
    ? STUDIO_STATE.visible
    : [...(STUDIO_STATE.scrollerFolderPhotos || []), ...getPhotos()];
  const n = list.length;
  if (!n) return;
  lightboxIndex = (lightboxIndex + step + n) % n;
  showLightbox();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeLightbox();
  }
  if (e.key === 'ArrowLeft') navigateLightbox(-1);
  if (e.key === 'ArrowRight') navigateLightbox(1);
});


/* Owner-only hint: a page opened straight from disk (file://) can't list folders or send the booking form. */
if (window.location.protocol === 'file:') {
  document.addEventListener('DOMContentLoaded', () => {
    const note = document.createElement('div');
    note.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;max-width:380px;padding:12px 16px;border-radius:16px;background:#18241E;color:#fff;font:12px/1.5 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);cursor:pointer';
    note.innerHTML = 'Preview from a file: new/moved photos, subfolders and the booking form will not work here. In Terminal, run <b>python3 -m http.server 8000</b> inside this folder, then open <b>http://localhost:8000</b>. (Click to dismiss)';
    note.addEventListener('click', () => note.remove());
    document.body.appendChild(note);
  });
}


/* Add ?debug to the page address (e.g. kenneth-tong.github.io/ktagged/?debug) to see what the site loaded. */
if (/[?&]debug\b/.test(window.location.search)) {
  window.addEventListener('load', () => setTimeout(() => {
    const dec = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    const scroller = (STUDIO_STATE.scrollerFolderPhotos || []).map((p, i) =>
      `  ${i + 1}. ${dec(String(p.src).split('/scroller/')[1] || p.src)}`);
    const folders = typeof window.__wbFolders === 'function' ? window.__wbFolders() : {};
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;max-width:480px;max-height:70vh;overflow:auto;margin:0;padding:12px 14px;border-radius:14px;background:#111;color:#9f9;font:11px/1.45 ui-monospace,monospace;white-space:pre-wrap;box-shadow:0 6px 20px rgba(0,0,0,.35)';
    box.textContent = ['Photo list from:', '  ' + (window.__IMG_SOURCE || 'unknown'), '', 'Home scroller order:']
      .concat(scroller.length ? scroller : ['  (none)'], ['', 'Folders (photo count):'],
        Object.entries(folders).map(([k, v]) => `  ${k}: ${v}`)).join('\n');
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
  }, 6000));
}


/* Phones only (under 640px): compact 2-column photo grid in Selected Work. Desktop/tablet untouched.
   Injected from here so it always loads together with the gallery code. */
(function injectMobileGridCss() {
  if (document.getElementById('ktagged-mobile-css')) return;
  const css = `
    @media (max-width: 639px) {
      html body #gallery-masonry.masonry-grid { display: block !important; column-count: 2 !important; column-gap: 10px !important; grid-template-columns: none !important; }
      html body #gallery-masonry .masonry-item { display: block !important; break-inside: avoid !important; -webkit-column-break-inside: avoid !important; width: 100% !important; max-width: 100% !important; margin: 0 0 10px !important; border-radius: 1rem !important; }
      html body #gallery-masonry .masonry-item > div[style*="min-height"] { min-height: 8rem !important; }
      html body #gallery-masonry .masonry-item figcaption { padding: 0.45rem 0.6rem !important; }
      html body #gallery-masonry .masonry-item figcaption span { display: block !important; font-size: 8.5px !important; letter-spacing: 0.06em !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      html body #gallery-masonry .masonry-item figcaption p { font-size: 11.5px !important; margin-top: 0 !important; }
    }`;
  const el = document.createElement('style');
  el.id = 'ktagged-mobile-css';
  el.textContent = css;
  document.head.appendChild(el);
})();
