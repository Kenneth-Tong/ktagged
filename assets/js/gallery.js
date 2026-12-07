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
async function fetchGitHubImgTree() {
  if (_cachedGitHubTree) return _cachedGitHubTree;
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
        if (dirs.length