/* ==========================================================================
   Work page browser
   - Categories  = folders directly inside assets/img/collections/
   - Subcategories = any folders inside those (any depth)
   - Everything is discovered from the folders; nothing is hardcoded.
   - Search matches photo names AND folder names (e.g. "sports").
   Load this AFTER gallery.js (it replaces gallery.js's Work-page renderer).
   ========================================================================== */
(function () {
  'use strict';

  const ROOT = 'assets/img/collections';
  const INDEX_URL = 'assets/img-index.json'; // written by .github/workflows/image-index.yml
  const PAGE_SIZE = 60;
  const MAX_CRAWL_DEPTH = 6;

  const S = {
    loading: true,
    root: null,
    path: [],        // folder names from the category down, e.g. ['portraits', 'instagram']
    q: '',
    viewAll: false,  // "Photos" mode at the top level
    shown: PAGE_SIZE,
    pending: null,   // navigation requested before the index finished loading
    visible: []
  };

  /* ---- helpers --------------------------------------------------------- */
  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  const isImg = (n) => /\.(jpe?g|png|webp|gif|avif)$/i.test(String(n || ''));
  const slug = (t) => String(t || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const safeDecode = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };

  function prettyFolder(name) {
    const base = safeDecode(String(name || '')).replace(/^\d+[\s._-]+/, ''); // "01-events" -> "events"
    const words = base.split(/[-_\s]+/).filter(Boolean).map((w) => {
      if (/^linkedin$/i.test(w)) return 'LinkedIn';
      if (/[A-Z]/.test(w)) return w;               // keep "USA", "NYC", "McKay"
      return w.charAt(0).toUpperCase() + w.slice(1);
    });
    return words.join(' ') || safeDecode(String(name || ''));
  }

  function prettyFile(name) {
    const base = safeDecode(String(name || '')).replace(/\.[a-z0-9]+$/i, '');
    return base.replace(/[-_]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()).trim() || 'Photo';
  }

  const pathAttr = (p) => p.map(encodeURIComponent).join('/');
  const parseAttr = (v) => (v ? v.split('/').map(decodeURIComponent) : []);

  /* ---- discovery ------------------------------------------------------- */
  async function crawl(dir, depth, out) {
    if (depth > MAX_CRAWL_DEPTH || typeof listDirectoryEntries !== 'function') return;
    const l = await listDirectoryEntries(dir);
    (l.files || []).forEach((f) => out.push(`${dir}/${f}`));
    for (const d of (l.dirs || [])) await crawl(`${dir}/${d}`, depth + 1, out);
  }

  async function fetchPaths() {
    // 1) prebuilt index (fast, no API limits)
    try {
      const r = await fetch(INDEX_URL, { cache: 'no-cache' });
      if (r.ok) {
        const d = await r.json();
        const f = Array.isArray(d) ? d : d && d.files;
        if (Array.isArray(f) && f.length) return f;
      }
    } catch (e) { /* fall through */ }

    // 2) GitHub tree API (reuses gallery.js)
    if (typeof fetchGitHubImgTree === 'function') {
      try {
        const t = await fetchGitHubImgTree();
        if (Array.isArray(t)) return t.filter((n) => n && n.type === 'blob').map((n) => n.path);
      } catch (e) { /* fall through */ }
    }

    // 3) walk folders (local dev servers with directory listing)
    const out = [];
    try { await crawl(ROOT, 0, out); } catch (e) { /* ignore */ }
    return out;
  }

  function buildItems(paths) {
    const prefix = `${ROOT}/`;
    const items = [];
    (paths || []).forEach((raw) => {
      const p = String(raw || '').replace(/^\.?\/+/, '');
      if (!p.startsWith(prefix) || !isImg(p)) return;
      const segs = p.slice(prefix.length).split('/');
      if (segs.length < 2 || segs.some((s) => s.startsWith('.'))) return; // needs a category folder
      const folders = segs.slice(0, -1);
      const file = segs[segs.length - 1];
      items.push({
        id: `wb-${items.length}`,
        src: `${ROOT}/${segs.map(encodeURIComponent).join('/')}`,
        rel: segs.join('/'),
        title: prettyFile(file),
        folders,
        category: slug(folders[0]),
        categoryLabel: prettyFolder(folders[0]),
        subcategory: folders.slice(1).join('/'),
        subcategoryLabel: folders.slice(1).map(prettyFolder).join(' › '),
        hay: [...folders.map(prettyFolder), ...folders, prettyFile(file)].join(' ').toLowerCase()
      });
    });
    items.sort((a, b) => natural(a.rel, b.rel));
    return items;
  }

  function buildTree(items) {
    const root = { name: '', title: 'All Work', path: [], children: new Map(), all: [] };
    items.forEach((it) => {
      let node = root;
      root.all.push(it);
      it.folders.forEach((f) => {
        let child = node.children.get(f);
        if (!child) {
          child = { name: f, title: prettyFolder(f), path: node.path.concat(f), children: new Map(), all: [] };
          node.children.set(f, child);
        }
        node = child;
        node.all.push(it);
      });
    });
    return root;
  }

  const kidsOf = (node) => [...node.children.values()].sort((a, b) => natural(a.name, b.name));

  function getNode(path) {
    let node = S.root;
    for (const seg of path) {
      if (!node) return null;
      node = node.children.get(seg);
    }
    return node || null;
  }

  function resolveFolder(node, idOrName) {
    if (!node || !idOrName) return null;
    const s = slug(idOrName);
    return kidsOf(node).find((k) => k.name === idOrName || slug(k.name) === s || slug(k.title) === s) || null;
  }

  /* ---- search ---------------------------------------------------------- */
  function tokens() { return S.q.toLowerCase().split(/\s+/).filter(Boolean); }
  function matcher() {
    const t = tokens();
    return t.length ? (it) => t.every((w) => it.hay.includes(w)) : () => true;
  }

  /* ---- UI scaffolding -------------------------------------------------- */
  function ensureControls() {
    if (document.getElementById('wb-controls')) return true;
    const anchor = document.getElementById('subcollection-tabs') || document.getElementById('album-tabs');
    if (!anchor || !anchor.parentNode) return false;

    // The old tab bars are replaced by the new controls.
    ['subcollection-tabs', 'album-tabs', 'collection-back-bar'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    });

    const wrap = document.createElement('div');
    wrap.id = 'wb-controls';
    wrap.className = 'space-y-3';
    wrap.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center gap-3">
        <div class="relative flex-1 max-w-xl">
          <svg class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#55655C] pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"/></svg>
          <input id="wb-search" type="search" autocomplete="off" placeholder="Search photos, folders, or categories…"
            class="w-full pl-10 pr-10 py-2.5 rounded-full border border-[#DCE7E1] bg-white text-sm text-[#18241E] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/40" />
          <button id="wb-clear" type="button" aria-label="Clear search"
            class="hidden absolute right-3.5 top-1/2 -translate-y-1/2 text-[#55655C] hover:text-[#18241E] text-xl leading-none">×</button>
        </div>
        <span id="wb-count" class="text-xs font-mono text-[#55655C]"></span>
      </div>
      <nav id="wb-crumbs" class="hidden" aria-label="Breadcrumb"></nav>
      <div id="wb-rows" class="space-y-2.5"></div>`;
    anchor.parentNode.insertBefore(wrap, anchor);

    const grid = document.getElementById('gallery-masonry');
    if (grid && grid.parentNode && !document.getElementById('wb-more-wrap')) {
      const more = document.createElement('div');
      more.id = 'wb-more-wrap';
      more.className = 'hidden mt-10 text-center';
      grid.parentNode.insertBefore(more, grid.nextSibling);
    }

    const input = document.getElementById('wb-search');
    let timer = null;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { S.q = input.value.trim(); S.shown = PAGE_SIZE; render(); }, 120);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') clearSearch(); });
    document.getElementById('wb-clear').addEventListener('click', clearSearch);

    wrap.addEventListener('click', onControlClick);
    const more = document.getElementById('wb-more-wrap');
    if (more) more.addEventListener('click', (e) => {
      if (e.target.closest('[data-wb-more]')) { S.shown += PAGE_SIZE; render(); }
    });
    const overview = document.getElementById('collections-overview-grid');
    if (overview) {
      overview.addEventListener('click', onControlClick);
      overview.addEventListener('keydown', (e) => { if (e.key === 'Enter') onControlClick(e); });
    }
    return true;
  }

  function clearSearch() {
    const input = document.getElementById('wb-search');
    if (input) input.value = '';
    S.q = '';
    S.shown = PAGE_SIZE;
    render();
  }

  function onControlClick(e) {
    const btn = e.target.closest('[data-wb-go],[data-wb-all],[data-wb-everywhere]');
    if (!btn) return;
    if (btn.hasAttribute('data-wb-everywhere')) { S.path = []; S.viewAll = true; }
    else if (btn.hasAttribute('data-wb-all')) { S.path = []; S.viewAll = true; }
    else { S.path = parseAttr(btn.getAttribute('data-wb-go')); S.viewAll = false; }
    S.shown = PAGE_SIZE;
    render();
  }

  /* ---- rendering ------------------------------------------------------- */
  const CHIP_ON = 'font-bold bg-[#18241E] text-white shadow-xs';
  const CHIP_OFF = 'font-medium bg-white text-[#55655C] hover:text-[#18241E] border border-[#DCE7E1]';

  function chip(attrs, label, count, active, dim) {
    return `<button type="button" ${attrs} class="px-4 py-2 rounded-full text-xs sm:text-sm font-display transition-all ${active ? CHIP_ON : CHIP_OFF} ${dim && !active ? 'opacity-40' : ''}">${escH(label)} (${count})</button>`;
  }

  function renderRows(match) {
    const rowsEl = document.getElementById('wb-rows');
    if (!rowsEl) return;
    const html = [];
    const count = (node) => (S.q ? node.all.filter(match).length : node.all.length);

    for (let d = 0; d <= S.path.length; d++) {
      const node = getNode(S.path.slice(0, d));
      if (!node) break;
      const kids = kidsOf(node);
      if (!kids.length) continue;

      const label = d === 0 ? 'Categories' : node.title;
      const allActive = d === 0 ? (S.path.length === 0 && S.viewAll) : S.path.length === d;
      const allAttr = d === 0 ? 'data-wb-all="1"' : `data-wb-go="${escH(pathAttr(node.path))}"`;
      const allLabel = d === 0 ? 'All Work' : `All ${node.title}`;

      html.push(`
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[10px] uppercase tracking-[0.16em] font-bold text-[#2D6A4F] w-full sm:w-auto sm:min-w-[6.5rem]">${escH(label)}</span>
          ${chip(allAttr, allLabel, count(node), allActive, false)}
          ${kids.map((k) => {
            const n = count(k);
            return chip(`data-wb-go="${escH(pathAttr(k.path))}"`, k.title, n, S.path[d] === k.name, S.q && n === 0);
          }).join('')}
        </div>`);
    }
    rowsEl.innerHTML = html.join('');
  }

  function renderCrumbs() {
    const el = document.getElementById('wb-crumbs');
    if (!el) return;
    if (!S.path.length) { el.className = 'hidden'; el.innerHTML = ''; return; }
    el.className = 'flex flex-wrap items-center gap-1.5 text-xs font-display';
    const parts = [`<button type="button" data-wb-all="1" class="text-[#2D6A4F] font-semibold hover:underline">All Work</button>`];
    S.path.forEach((seg, i) => {
      const node = getNode(S.path.slice(0, i + 1));
      const title = node ? node.title : prettyFolder(seg);
      parts.push('<span class="text-[#55655C]">›</span>');
      parts.push(i === S.path.length - 1
        ? `<span class="font-bold text-[#18241E]">${escH(title)}</span>`
        : `<button type="button" data-wb-go="${escH(pathAttr(S.path.slice(0, i + 1)))}" class="text-[#2D6A4F] font-semibold hover:underline">${escH(title)}</button>`);
    });
    el.innerHTML = parts.join(' ');
  }

  function renderOverviewCards() {
    const grid = document.getElementById('collections-overview-grid');
    if (!grid) return;
    const cats = kidsOf(S.root);
    if (!cats.length) {
      grid.innerHTML = `<p class="text-sm text-[#55655C] py-8 col-span-full">No category folders found yet. Add a folder with photos inside <code class="font-mono text-[#18241E]">${ROOT}/</code> (for example <code class="font-mono text-[#18241E]">${ROOT}/events/</code>).</p>`;
      return;
    }
    grid.innerHTML = cats.map((cat, idx) => {
      const cover = cat.all[0];
      const kids = kidsOf(cat);
      const summary = kids.length ? kids.map((k) => k.title).join(' • ') : 'Open collection photos →';
      return `
        <article data-wb-go="${escH(pathAttr(cat.path))}" role="button" tabindex="0"
          class="group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div class="relative h-52 w-full bg-[#F5F8F6] border-b border-[#DCE7E1] p-4 flex flex-col justify-between overflow-hidden">
            ${cover ? `<img src="${escH(cover.src)}" data-orig-src="${escH(cover.src)}" alt="${escH(cat.title)}" loading="lazy" onerror="if(window.smartImgError)smartImgError(this)" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />` : ''}
            <div class="relative z-10 flex items-center justify-between gap-2">
              <span class="px-3 py-1 rounded-full bg-white/95 text-[#18241E] border border-[#DCE7E1] text-[11px] font-semibold">${cat.all.length} ${cat.all.length === 1 ? 'Photo' : 'Photos'}</span>
              ${kids.length ? `<span class="px-2.5 py-1 rounded-full bg-[#18241E]/90 text-white text-[10px] font-bold tracking-wide">${kids.length} ${kids.length === 1 ? 'Subfolder' : 'Subfolders'}</span>` : ''}
            </div>
          </div>
          <div class="p-5 flex items-center justify-between gap-3 bg-white">
            <div class="min-w-0">
              <h3 class="font-display font-bold text-lg text-[#18241E] group-hover:text-[#2D6A4F] transition-colors truncate">${escH(cat.title)}</h3>
              <p class="text-xs text-[#55655C] mt-1 truncate">${escH(summary)}</p>
            </div>
            <span class="text-[#55655C] group-hover:text-[#2D6A4F] font-bold text-base">↗</span>
          </div>
        </article>`;
    }).join('');
  }

  function renderPhotoGrid(list, node) {
    const grid = document.getElementById('gallery-masonry');
    const moreWrap = document.getElementById('wb-more-wrap');
    if (!grid) return;

    if (!list.length) {
      const hint = S.path.length ? `${ROOT}/${S.path.join('/')}/` : `${ROOT}/`;
      grid.innerHTML = S.q
        ? `<div class="py-12 text-sm text-[#55655C]">No photos match “${escH(S.q)}”${S.path.length ? ` in ${escH(node.title)}` : ''}.
             ${S.path.length ? `<button type="button" data-wb-everywhere="1" class="ml-1 text-[#2D6A4F] font-semibold hover:underline">Search all work instead</button>` : ''}</div>`
        : `<p class="text-[#55655C] text-sm py-12">No photos here yet — add images to <code class="font-mono text-[#18241E]">${escH(hint)}</code>.</p>`;
      if (moreWrap) { moreWrap.className = 'hidden'; moreWrap.innerHTML = ''; }
      return;
    }

    const slice = list.slice(0, S.shown);
    grid.innerHTML = slice.map((p, i) => {
      const badge = p.subcategoryLabel ? `${p.categoryLabel} • ${p.subcategoryLabel}` : p.categoryLabel;
      return `
      <figure class="masonry-item group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1]" onclick="openLightbox(${i})">
        <img src="${escH(p.src)}" alt="${escH(p.title)}" data-orig-src="${escH(p.src)}" onerror="if(window.smartImgError)smartImgError(this)" loading="lazy" class="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.02]" />
        <figcaption class="p-4 bg-white">
          <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">${escH(badge)}</span>
          <p class="font-display font-bold text-sm text-[#18241E] mt-0.5">${escH(p.title)}</p>
        </figcaption>
      </figure>`;
    }).join('');

    if (moreWrap) {
      if (list.length > S.shown) {
        moreWrap.className = 'mt-10 text-center';
        moreWrap.innerHTML = `<button type="button" data-wb-more="1" class="px-6 py-3 rounded-full bg-[#18241E] text-white font-display font-bold text-sm hover:bg-[#21523C] transition-colors">Show more (${list.length - S.shown} left)</button>`;
      } else {
        moreWrap.className = 'hidden';
        moreWrap.innerHTML = '';
      }
    }
  }

  function render() {
    if (!ensureControls()) return;

    const titleEl = document.getElementById('active-album-title');
    const descEl = document.getElementById('active-album-desc');
    const overviewGrid = document.getElementById('collections-overview-grid');
    const photoGrid = document.getElementById('gallery-masonry');
    const switcher = document.getElementById('work-mode-switcher');
    const colsBtn = document.getElementById('view-mode-collections-btn');
    const photosBtn = document.getElementById('view-mode-photos-btn');
    const countEl = document.getElementById('wb-count');
    const clearBtn = document.getElementById('wb-clear');
    const moreWrap = document.getElementById('wb-more-wrap');

    if (clearBtn) clearBtn.classList.toggle('hidden', !S.q);

    if (S.loading || !S.root) {
      if (titleEl) titleEl.textContent = 'Collections';
      if (overviewGrid) { overviewGrid.classList.remove('hidden'); overviewGrid.innerHTML = '<p class="text-sm text-[#55655C] py-8 col-span-full">Loading portfolio…</p>'; }
      if (photoGrid) { photoGrid.classList.add('hidden'); photoGrid.innerHTML = ''; }
      if (moreWrap) moreWrap.className = 'hidden';
      return;
    }

    // If a folder was deleted/renamed, step back to the nearest folder that exists.
    while (S.path.length && !getNode(S.path)) S.path.pop();

    const node = getNode(S.path) || S.root;
    const match = matcher();
    const atTop = S.path.length === 0;
    const overview = atTop && !S.viewAll && !S.q;

    // Mode switcher only matters at the top level.
    if (switcher) switcher.classList.toggle('hidden', !atTop);
    if (colsBtn && photosBtn) {
      const on = 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-bold bg-forest text-white transition-all';
      const off = 'px-5 py-2 rounded-full text-xs sm:text-sm font-display font-medium text-forest-muted hover:text-forest transition-all';
      colsBtn.className = overview ? on : off;
      photosBtn.className = overview ? off : on;
    }

    renderCrumbs();
    renderRows(match);

    if (overview) {
      if (titleEl) titleEl.textContent = 'Collections';
      if (descEl) descEl.textContent = 'Pick a category to explore its subcategories, or search by name.';
      if (countEl) countEl.textContent = `${S.root.all.length} photos`;
      if (overviewGrid) overviewGrid.classList.remove('hidden');
      renderOverviewCards();
      if (photoGrid) { photoGrid.classList.add('hidden'); photoGrid.innerHTML = ''; }
      if (moreWrap) moreWrap.className = 'hidden';
      S.visible = [];
      if (typeof STUDIO_STATE !== 'undefined') STUDIO_STATE.visible = [];
      return;
    }

    if (overviewGrid) { overviewGrid.classList.add('hidden'); overviewGrid.innerHTML = ''; }
    if (photoGrid) photoGrid.classList.remove('hidden');

    const list = S.q ? node.all.filter(match) : node.all;
    S.visible = list;
    if (typeof STUDIO_STATE !== 'undefined') STUDIO_STATE.visible = list; // lets the lightbox page through exactly what's shown

    if (titleEl) titleEl.textContent = atTop ? (S.q ? 'Search Results' : 'All Photos') : node.title;
    if (descEl) {
      const kids = kidsOf(node);
      descEl.textContent = S.q
        ? `Showing matches for “${S.q}”${atTop ? ' across all work' : ` in ${node.title}`}.`
        : kids.length
          ? `Choose a subcategory below, or browse everything in ${atTop ? 'the archive' : node.title}.`
          : `Viewing all photos in ${node.title}.`;
    }
    if (countEl) countEl.textContent = `${list.length} ${S.q ? (list.length === 1 ? 'result' : 'results') : (list.length === 1 ? 'photo' : 'photos')}`;

    renderPhotoGrid(list, node);
  }

  /* ---- load ------------------------------------------------------------ */
  async function load() {
    S.loading = true;
    render();
    let paths = [];
    try { paths = await fetchPaths(); } catch (e) { paths = []; }
    S.root = buildTree(buildItems(paths));
    S.loading = false;

    if (S.pending) {
      const p = S.pending; S.pending = null;
      applyOpen(p.cat, p.sub);
    }
    render();
  }

  function applyOpen(catId, subId) {
    const cat = resolveFolder(S.root, catId);
    if (!cat) { S.path = []; S.viewAll = false; return; }
    S.path = [cat.name];
    S.viewAll = false;
    if (subId && subId !== 'all' && subId !== '__general__') {
      const sub = resolveFolder(cat, subId);
      if (sub) S.path.push(sub.name);
    }
    S.q = '';
    const input = document.getElementById('wb-search');
    if (input) input.value = '';
    S.shown = PAGE_SIZE;
  }

  /* ---- replace gallery.js's Work-page functions ------------------------ */
  window.renderGallery = render;
  window.renderTabs = function () {};
  window.renderSubcollectionTabs = function () {};
  window.renderCollectionsOverviewGrid = function () {};

  window.openCollectionPhotos = function (categoryId, subcategoryId) {
    if (!categoryId || categoryId === 'all') { S.path = []; S.viewAll = true; render(); return; }
    if (S.loading || !S.root) { S.pending = { cat: categoryId, sub: subcategoryId }; return; }
    applyOpen(categoryId, subcategoryId);
    render();
  };
  window.filterAlbum = function (id) { window.openCollectionPhotos(!id || id === 'all' ? 'all' : id); };
  window.filterSubcollection = function (subId) {
    if (!S.root) return;
    const cat = S.path.length ? S.path[0] : null;
    if (!cat) return;
    if (!subId || subId === 'all') { S.path = [cat]; }
    else {
      const sub = resolveFolder(getNode([cat]), subId);
      S.path = sub ? [cat, sub.name] : [cat];
    }
    S.shown = PAGE_SIZE;
    render();
  };
  window.backToAllCollections = function () { S.path = []; S.viewAll = false; clearSearch(); };
  window.setWorkViewMode = function (mode) {
    S.path = [];
    S.viewAll = mode === 'photos';
    S.shown = PAGE_SIZE;
    render();
  };
  window.refreshWorkIndex = load; // call from the console to re-scan without reloading

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
