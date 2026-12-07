(function () {
  'use strict';

  const CANDIDATE_ROOTS = ['assets/img/collections', 'img/collections'];
  const INDEX_URLS = ['assets/img-index.json', 'img-index.json'];
  const PAGE_SIZE = 60;
  const MAX_CRAWL_DEPTH = 6;

  const S = {
    loading: true,
    root: null,
    activeRoot: CANDIDATE_ROOTS[0],
    path: [],
    q: '',
    viewAll: false,
    shown: PAGE_SIZE,
    pending: null,
    visible: []
  };

  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  const isImg = (n) => /\.(jpe?g|png|webp|gif|avif)$/i.test(String(n || ''));
  const slug = (t) => String(t || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const safeDecode = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };

  function prettyFolder(name) {
    const base = safeDecode(String(name || '')).replace(/^\d+[\s._-]+/, '');
    const words = base.split(/[-_\s]+/).filter(Boolean).map((w) => {
      if (/^linkedin$/i.test(w)) return 'LinkedIn';
      if (/[A-Z]/.test(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    });
    return words.join(' ') || safeDecode(String(name || ''));
  }

  function prettyFile(name) {
    return safeDecode(String(name || '')).replace(/\.[a-z0-9]+$/i, '').trim() || 'Photo';
  }

  const pathAttr = (p) => p.map(encodeURIComponent).join('/');
  const parseAttr = (v) => (v ? v.split('/').map(decodeURIComponent) : []);

  async function crawl(dir, depth, out) {
    if (depth > MAX_CRAWL_DEPTH || typeof listDirectoryEntries !== 'function') return;
    const l = await listDirectoryEntries(dir);
    (l.files || []).forEach((f) => out.push(`${dir}/${f}`));
    for (const d of (l.dirs || [])) await crawl(`${dir}/${d}`, depth + 1, out);
  }

  async function fetchPaths() {
    let dims = {};
    let indexFiles = [];

    for (const url of INDEX_URLS) {
      try {
        const r = await fetch(`${url}?_cb=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) {
          const d = await r.json();
          const f = Array.isArray(d) ? d : d && d.files;
          if (Array.isArray(f) && f.length) {
            dims = (d && d.dims) || {};
            window.THUMB_SET = new Set(Object.keys(dims));
            indexFiles = f;
            break;
          }
        }
      } catch (e) {}
    }

    // Local preview: crawl the real folders on disk first
    if (window.IS_LOCAL_HOST) {
      const live = [];
      for (const r of CANDIDATE_ROOTS) {
        try { await crawl(r, 0, live); if (live.length) break; } catch (e) {}
      }
      if (live.length) return { paths: live, dims };
    }

    // Prefer live GitHub repo tree first so newly added subfolders (like events/sports) show up immediately
    if (typeof fetchGitHubImgTree === 'function') {
      try {
        const t = await fetchGitHubImgTree();
        if (Array.isArray(t) && t.length) {
          const paths = t.filter((n) => n && n.type === 'blob').map((n) => n.path);
          if (paths.some((p) => String(p).includes('/collections/'))) {
            return { paths, dims };
          }
        }
      } catch (e) {}
    }

    if (indexFiles.length) {
      return { paths: indexFiles, dims };
    }

    const out = [];
    for (const r of CANDIDATE_ROOTS) {
      try {
        await crawl(r, 0, out);
        if (out.length) break;
      } catch (e) {}
    }
    return { paths: out, dims: {} };
  }

  function resolveRootFromPaths(paths) {
    for (const r of CANDIDATE_ROOTS) {
      if ((paths || []).some((p) => String(p || '').replace(/^\.?\/+/, '').startsWith(`${r}/`))) {
        return r;
      }
    }
    return CANDIDATE_ROOTS[0];
  }

  function buildItems(paths, dims, rootPrefix) {
    const prefix = `${rootPrefix}/`;
    const items = [];
    const seenRel = new Set();   // Mac treats Events/events as one folder; GitHub keeps both, so skip duplicates
    (paths || []).forEach((raw) => {
      const p = String(raw || '').replace(/^\.?\/+/, '');
      if (!p.startsWith(prefix) || !isImg(p)) return;
      const segs = p.slice(prefix.length).split('/');
      if (segs.length < 2 || segs.some((s) => s.startsWith('.'))) return;
      const dupKey = segs.join('/').toLowerCase();
      if (seenRel.has(dupKey)) return;
      seenRel.add(dupKey);
      const folders = segs.slice(0, -1);
      const file = segs[segs.length - 1];
      const src = `${rootPrefix}/${segs.map(encodeURIComponent).join('/')}`;
      const d = dims && dims[p];
      items.push({
        id: `wb-${items.length}`,
        src,
        thumb: typeof thumbSrc === 'function' ? thumbSrc(src) : src,
        ratio: d && d[0] && d[1] ? `${d[0]} / ${d[1]}` : '',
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

  const folderKey = (name) => slug(prettyFolder(name)) || String(name).toLowerCase();

  function buildTree(items) {
    const root = { name: '', title: 'All Work', path: [], children: new Map(), all: [] };
    items.forEach((it) => {
      let node = root;
      root.all.push(it);
      it.folders.forEach((f) => {
        const key = folderKey(f);
        let child = node.children.get(key);
        if (!child) {
          child = { name: key, title: prettyFolder(f), path: node.path.concat(key), children: new Map(), all: [] };
          node.children.set(key, child);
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

  function tokens() { return S.q.toLowerCase().split(/\s+/).filter(Boolean); }
  function matcher() {
    const t = tokens();
    return t.length ? (it) => t.every((w) => it.hay.includes(w)) : () => true;
  }

  function stripWorkHeaderButtons() {
    const workSection = document.getElementById('page-work');
    if (!workSection) return;
    workSection.querySelectorAll('button, div').forEach((el) => {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (el.tagName === 'BUTTON' && /^Book Similar Shoot$/i.test(txt)) {
        el.remove();
      } else if (el.tagName === 'DIV' && /^STRUCTURE\s+Folder & Subfolder Sync$/i.test(txt)) {
        el.remove();
      }
    });
  }

  function ensureControls() {
    stripWorkHeaderButtons();
    if (document.getElementById('wb-controls')) return true;
    const anchor = document.getElementById('subcollection-tabs') || document.getElementById('album-tabs');
    if (!anchor || !anchor.parentNode) return false;

    ['subcollection-tabs', 'album-tabs', 'collection-back-bar'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    });

    const wrap = document.createElement('div');
    wrap.id = 'wb-controls';
    wrap.className = 'rounded-3xl bg-white border border-[#DCE7E1] shadow-[0_1px_2px_rgba(24,36,30,0.04)] overflow-hidden';
    wrap.innerHTML = `
      <div class="p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div class="relative flex-1">
          <svg class="w-[18px] h-[18px] absolute left-4 top-1/2 -translate-y-1/2 text-[#7B8A82] pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"/></svg>
          <input id="wb-search" type="search" autocomplete="off" spellcheck="false" aria-label="Search photos"
            placeholder="Search by photo, subcategory, or category (e.g. sports, instagram)"
            class="w-full h-12 pl-12 pr-24 rounded-2xl bg-[#F5F8F6] border border-transparent text-[15px] text-[#18241E] placeholder:text-[#7B8A82] focus:outline-none focus:bg-white focus:border-[#2D6A4F] focus:ring-4 focus:ring-[#2D6A4F]/10 transition" />
          <div class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
            <button id="wb-clear" type="button" aria-label="Clear search"
              class="hidden w-6 h-6 rounded-full bg-[#DCE7E1] hover:bg-[#C9D9D0] text-[#18241E] text-sm leading-none items-center justify-center transition-colors">×</button>
            <kbd id="wb-kbd" class="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#DCE7E1] bg-white text-[11px] font-mono text-[#7B8A82]">/</kbd>
          </div>
        </div>
        <div id="wb-switch-slot" class="shrink-0 flex"></div>
      </div>
      <div id="wb-rows" class="px-3 sm:px-4 py-3.5 space-y-3.5 border-t border-[#E6EEE9] bg-[#FAFCFB]"></div>
      <div class="px-4 py-3 border-t border-[#E6EEE9] flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-[3rem]">
        <nav id="wb-crumbs" aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-[13px] font-display"></nav>
        <div class="flex items-center gap-3">
          <span id="wb-count" class="text-[13px] font-display font-semibold text-[#18241E] tabular-nums"></span>
          <button id="wb-reset" type="button" class="hidden text-[13px] font-display font-semibold text-[#2D6A4F] hover:underline">Clear filters</button>
        </div>
      </div>
      <div id="wb-subrows" class="hidden px-3 sm:px-4 py-3.5 space-y-3.5 border-t border-[#E6EEE9] bg-[#FAFCFB]"></div>`;
    anchor.parentNode.insertBefore(wrap, anchor);

    const sw = document.getElementById('work-mode-switcher');
    const slot = document.getElementById('wb-switch-slot');
    if (sw && slot) {
      sw.classList.remove('hidden');
      sw.className = 'inline-flex p-1 rounded-full bg-[#F5F8F6] border border-[#DCE7E1]';
      slot.appendChild(sw);
    }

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
    document.getElementById('wb-reset').addEventListener('click', () => {
      input.value = ''; S.q = ''; S.path = []; S.viewAll = false; S.shown = PAGE_SIZE; render();
    });
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      const onWork = document.getElementById('page-work')?.classList.contains('active');
      if (e.key === '/' && !typing && onWork && !e.metaKey && !e.ctrlKey) { e.preventDefault(); input.focus(); }
    });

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

  const CHIP_BASE = 'h-9 px-3.5 inline-flex items-center gap-2 rounded-full text-[13px] font-display font-semibold whitespace-nowrap transition-all shrink-0';
  const CHIP_ON = 'bg-[#18241E] text-white shadow-sm';
  const CHIP_OFF = 'bg-white border border-[#DCE7E1] text-[#3B4A42] hover:border-[#2D6A4F] hover:text-[#18241E]';

  function chip(attrs, label, count, active, dim) {
    const badge = active ? 'bg-white/15 text-white/85' : 'bg-[#EBF2EE] text-[#55655C]';
    return `<button type="button" ${attrs} ${active ? 'aria-pressed="true"' : ''} class="${CHIP_BASE} ${active ? CHIP_ON : CHIP_OFF} ${dim && !active ? 'opacity-40' : ''}">
      <span>${escH(label)}</span><span class="px-1.5 min-w-[1.35rem] h-[1.15rem] inline-flex items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${badge}">${count}</span></button>`;
  }

  function renderRows(match) {
    const rowsEl = document.getElementById('wb-rows');
    if (!rowsEl) return;
    const html = [];      // top bar: main categories
    const subHtml = [];   // bar under the breadcrumb: subcategories of the selected category
    const count = (node) => (S.q ? node.all.filter(match).length : node.all.length);

    for (let d = 0; d <= S.path.length; d++) {
      const node = getNode(S.path.slice(0, d));
      if (!node) break;
      const kids = kidsOf(node);
      if (!kids.length) continue;

      const label = d === 0 ? 'Categories' : `${node.title} Subcategories`;
      const allActive = d === 0 ? (S.path.length === 0 && S.viewAll) : S.path.length === d;
      const allAttr = d === 0 ? 'data-wb-all="1"' : `data-wb-go="${escH(pathAttr(node.path))}"`;
      const allLabel = d === 0 ? 'All Photos' : `All ${node.title}`;
      const nested = d > 1;
      const sublevel = d > 0;

      (sublevel ? subHtml : html).push(`
        <div class="${nested ? 'wb-row-in pl-3 ml-1 border-l-2 border-[#2D6A4F]/25' : ''} flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <span class="text-[11px] uppercase tracking-[0.14em] font-bold ${sublevel ? 'text-[#2D6A4F]' : 'text-[#7B8A82]'} sm:w-36 shrink-0 truncate">${escH(label)}</span>
          <div class="wb-rail flex items-center gap-2 overflow-x-auto sm:overflow-visible sm:flex-wrap -mx-1 px-1 pb-0.5">
            ${chip(allAttr, allLabel, count(node), allActive, false)}
            ${kids.map((k) => {
              const n = count(k);
              return chip(`data-wb-go="${escH(pathAttr(k.path))}"`, k.title, n, S.path[d] === k.name, S.q && n === 0);
            }).join('')}
          </div>
        </div>`);
    }
    rowsEl.innerHTML = html.join('');
    rowsEl.classList.toggle('hidden', !html.length);
    const subEl = document.getElementById('wb-subrows');
    if (subEl) {
      subEl.innerHTML = subHtml.join('');
      subEl.classList.toggle('hidden', !subHtml.length);
    }
  }

  function renderCrumbs() {
    const el = document.getElementById('wb-crumbs');
    if (!el) return;
    if (!S.path.length) {
      el.innerHTML = `<span class="text-[#7B8A82]">${S.q ? 'Searching all collections' : (S.viewAll ? 'Showing all photos' : 'Select a collection to filter by subcategory')}</span>`;
      return;
    }
    const parts = [`<button type="button" data-wb-all="1" class="text-[#2D6A4F] font-semibold hover:underline">All Collections</button>`];
    S.path.forEach((seg, i) => {
      const node = getNode(S.path.slice(0, i + 1));
      const title = node ? node.title : prettyFolder(seg);
      parts.push('<span class="text-[#B2C1B8]">/</span>');
      parts.push(i === S.path.length - 1
        ? `<span class="font-bold text-[#18241E]">${escH(title)}</span>`
        : `<button type="button" data-wb-go="${escH(pathAttr(S.path.slice(0, i + 1)))}" class="text-[#2D6A4F] font-semibold hover:underline">${escH(title)}</button>`);
    });
    el.innerHTML = parts.join('');
  }

  function renderOverviewCards() {
    const grid = document.getElementById('collections-overview-grid');
    if (!grid) return;
    const cats = kidsOf(S.root);
    if (!cats.length) {
      grid.innerHTML = `<p class="text-sm text-[#55655C] py-8 col-span-full">No collection folders found yet. Add a folder with photos inside <code class="font-mono text-[#18241E]">${escH(S.activeRoot)}/</code> (for example <code class="font-mono text-[#18241E]">${escH(S.activeRoot)}/events/</code>).</p>`;
      return;
    }
    grid.innerHTML = cats.map((cat) => {
      const cover = cat.all[0];
      const kids = kidsOf(cat);
      const summary = kids.length ? kids.map((k) => k.title).join(' • ') : 'Open collection photos →';
      return `
        <article data-wb-go="${escH(pathAttr(cat.path))}" role="button" tabindex="0"
          class="group cursor-pointer rounded-3xl overflow-hidden bg-white border border-[#DCE7E1] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between">
          <div class="relative h-52 w-full bg-[#EBF2EE] border-b border-[#DCE7E1] p-4 flex flex-col justify-between overflow-hidden">
            ${cover ? `<img src="${escH(cover.thumb)}" data-orig-src="${escH(cover.src)}" alt="${escH(cat.title)}" loading="lazy" decoding="async" onload="this.classList.add('is-loaded')" onerror="(window.thumbError||window.smartImgError)(this)" class="fade-img absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />` : ''}
            <div class="relative z-10 flex items-center justify-between gap-2">
              <span class="px-3 py-1 rounded-full bg-white/95 text-[#18241E] border border-[#DCE7E1] text-[11px] font-semibold">${cat.all.length} ${cat.all.length === 1 ? 'Photo' : 'Photos'}</span>
              ${kids.length ? `<span class="px-2.5 py-1 rounded-full bg-[#18241E]/90 text-white text-[10px] font-bold tracking-wide">${kids.length} ${kids.length === 1 ? 'Subcategory' : 'Subcategories'}</span>` : ''}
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
      const hint = S.path.length ? `${S.activeRoot}/${S.path.join('/')}/` : `${S.activeRoot}/`;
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
        <div class="relative bg-[#EBF2EE] overflow-hidden" ${p.ratio ? `style="aspect-ratio:${p.ratio}"` : 'style="min-height:14rem"'}>
          <img src="${escH(p.thumb)}" alt="${escH(p.title)}" data-orig-src="${escH(p.src)}" decoding="async" loading="lazy"
            onload="this.classList.add('is-loaded')" onerror="(window.thumbError||window.smartImgError)(this)"
            class="fade-img ${p.ratio ? 'absolute inset-0 w-full h-full object-cover' : 'block w-full h-auto'} transition-transform duration-500 group-hover:scale-[1.03]" />
        </div>
        <figcaption class="px-4 py-3 bg-white">
          <span class="text-[10px] uppercase tracking-wider text-[#2D6A4F] font-bold">${escH(badge)}</span>
          <p class="font-display font-bold text-sm text-[#18241E] mt-0.5 truncate">${escH(p.title)}</p>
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

    if (clearBtn) { clearBtn.classList.toggle('hidden', !S.q); clearBtn.classList.toggle('flex', !!S.q); }
    const resetBtn = document.getElementById('wb-reset');
    if (resetBtn) resetBtn.classList.toggle('hidden', !(S.q || S.path.length || S.viewAll));

    if (S.loading || !S.root) {
      if (titleEl) titleEl.textContent = 'Collections';
      if (overviewGrid) { overviewGrid.classList.remove('hidden'); overviewGrid.innerHTML = '<p class="text-sm text-[#55655C] py-8 col-span-full">Loading portfolio…</p>'; }
      if (photoGrid) { photoGrid.classList.add('hidden'); photoGrid.innerHTML = ''; }
      if (moreWrap) moreWrap.className = 'hidden';
      return;
    }

    while (S.path.length && !getNode(S.path)) S.path.pop();

    const node = getNode(S.path) || S.root;
    const match = matcher();
    const atTop = S.path.length === 0;
    const overview = atTop && !S.viewAll && !S.q;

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
      if (descEl) descEl.textContent = 'Pick a category to explore its subcategories, or search by photo or folder name.';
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
    if (typeof STUDIO_STATE !== 'undefined') STUDIO_STATE.visible = list;

    if (titleEl) titleEl.textContent = atTop ? (S.q ? 'Search Results' : 'All Photos') : node.title;
    if (descEl) {
      const kids = kidsOf(node);
      descEl.textContent = S.q
        ? `Showing matches for “${S.q}”${atTop ? ' across all work' : ` in ${node.title}`}.`
        : kids.length
          ? `Choose a subcategory below to filter ${node.title}, or browse all photos in ${node.title}.`
          : `Viewing all photos in ${node.title}.`;
    }
    if (countEl) countEl.textContent = `${list.length} ${S.q ? (list.length === 1 ? 'result' : 'results') : (list.length === 1 ? 'photo' : 'photos')}`;

    renderPhotoGrid(list, node);
  }

  async function load() {
    S.loading = true;
    render();
    let found = { paths: [], dims: {} };
    try { found = await fetchPaths(); } catch (e) {}
    S.activeRoot = resolveRootFromPaths(found.paths);
    S.root = buildTree(buildItems(found.paths, found.dims, S.activeRoot));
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
  window.refreshWorkIndex = load;
  window.__wbFolders = function () {
    const m = {};
    ((S.root && S.root.all) || []).forEach((it) => { const k = it.folders.join('/'); m[k] = (m[k] || 0) + 1; });
    return m;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
