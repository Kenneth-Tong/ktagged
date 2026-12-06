// Gallery driven by window.PORTFOLIO_ITEMS (generated from category folders).
const STUDIO_STATE = { photos: [], inquiries: [], filter: 'all', visible: [] };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FEATURED_ALBUM_CARDS = [
  {
    category: 'portraits-graduation',
    title: 'Campus & Graduation',
    subtitle: 'Open full gallery →',
    slotLabel: 'Empty Photo Slot — Upload to assets/img/portfolio/portraits-graduation/'
  },
  {
    category: 'headshots-editorial',
    title: 'Studio & Executive Headshots',
    subtitle: 'Open full gallery →',
    slotLabel: 'Empty Photo Slot — Upload to assets/img/portfolio/headshots-editorial/'
  },
  {
    category: 'events-athletics',
    title: 'Events & Athletics',
    subtitle: 'Open full gallery →',
    slotLabel: 'Empty Photo Slot — Upload to assets/img/portfolio/events-athletics/'
  },
  {
    category: 'city-scenic-editorial',
    title: 'City & Scenic Editorial',
    subtitle: 'Open full gallery →',
    slotLabel: 'Empty Photo Slot — Upload to assets/img/portfolio/city-scenic-editorial/'
  }
];

function getPhotos() {
  return Array.isArray(window.PORTFOLIO_ITEMS) ? window.PORTFOLIO_ITEMS : [];
}

function getCategories() {
  const seen = new Map();
  FEATURED_ALBUM_CARDS.forEach((c) => seen.set(c.category, c.title));
  getPhotos().forEach((p) => seen.set(p.category, p.categoryLabel));
  return [...seen].map(([id, label]) => ({ id, label }));
}

function renderTabs() {
  const el = document.getElementById('album-tabs');
  if (!el) return;
  const photos = getPhotos();
  const tab = (id, label, count) => {
    const on = STUDIO_STATE.filter === id;
    return `<button onclick="filterAlbum('${esc(id)}')" class="album-tab px-5 py-2.5 rounded-full text-xs sm:text-sm font-display ${on ? 'font-bold bg-espresso text-alabaster shadow-sm' : 'font-medium bg-alabaster-warm text-espresso-muted hover:text-espresso'} transition-all">${esc(label)} (${count})</button>`;
  };
  el.innerHTML = tab('all', 'All Work', photos.length) +
    getCategories().map((c) => tab(c.id, c.label, photos.filter((p) => p.category === c.id).length)).join('');
}

function renderGallery() {
  const grid = document.getElementById('gallery-masonry');
  if (!grid) return;
  const photos = getPhotos();
  STUDIO_STATE.visible = STUDIO_STATE.filter === 'all' ? photos : photos.filter((p) => p.category === STUDIO_STATE.filter);

  if (!STUDIO_STATE.visible.length) {
    grid.innerHTML = '<p class="text-espresso-muted text-sm py-12">Empty photo slots ready — upload images to assets/img/portfolio/&lt;category&gt;/ to populate this album.</p>';
  } else {
    grid.innerHTML = STUDIO_STATE.visible.map((p, i) => `
      <figure class="masonry-item group cursor-pointer rounded-3xl overflow-hidden bg-alabaster-card border border-espresso/10" onclick="openLightbox(${i})">
        <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" class="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.03]" />
        <figcaption class="p-4">
          <span class="text-[10px] uppercase tracking-wider text-terracotta font-bold">${esc(p.categoryLabel)}</span>
          <p class="font-display font-bold text-sm mt-0.5">${esc(p.title)}</p>
        </figcaption>
      </figure>`).join('');
  }
  renderTabs();
}

function filterAlbum(id) {
  STUDIO_STATE.filter = id;
  const cat = getCategories().find((c) => c.id === id);
  const title = document.getElementById('active-album-title');
  if (title) title.textContent = cat ? cat.label : 'All Work';
  renderGallery();
}

function scrollFeaturedAlbums(dir) {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const step = Math.max(300, Math.round(scroller.clientWidth * 0.65));
  scroller.scrollBy({ left: dir * step, behavior: 'smooth' });
}

function openFeaturedAlbum(categoryId) {
  switchPage('work');
  setTimeout(() => {
    filterAlbum(categoryId);
  }, 60);
}

function renderFeaturedAlbums() {
  const scroller = document.getElementById('featured-albums-scroller');
  if (!scroller) return;
  const photos = getPhotos();

  scroller.innerHTML = FEATURED_ALBUM_CARDS.map((card, idx) => {
    const matching = photos.filter((p) => p.category === card.category);
    const countLabel = `Album 0${idx + 1} • ${matching.length} ${matching.length === 1 ? 'Photo' : 'Photos'}`;
    const coverPhoto = matching[0];

    return `
      <article onclick="openFeaturedAlbum('${esc(card.category)}')"
        class="snap-start shrink-0 w-[85%] sm:w-[46%] lg:w-[24.2%] group cursor-pointer rounded-3xl overflow-hidden bg-alabaster-card border border-espresso/10 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col">
        <div class="relative h-56 sm:h-60 w-full bg-alabaster-warm flex flex-col justify-between p-4 overflow-hidden">
          ${coverPhoto
            ? `<img src="${esc(coverPhoto.src)}" alt="${esc(card.title)}" loading="lazy" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />`
            : `<div class="absolute inset-0 flex flex-col items-center justify-center p-5 text-center pointer-events-none">
                 <span class="text-[11px] font-mono uppercase tracking-wider text-espresso-muted">${esc(card.slotLabel)}</span>
               </div>`
          }
          <span class="relative z-10 self-start px-3 py-1 rounded-full bg-espresso/85 text-alabaster text-[11px] font-semibold tracking-wide">
            ${esc(countLabel)}
          </span>
          <span></span>
        </div>
        <div class="p-5 bg-alabaster-card flex items-end justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-base sm:text-lg text-espresso group-hover:text-terracotta transition-colors">
              ${esc(card.title)}
            </h3>
            <p class="text-xs text-espresso-muted mt-1">${esc(card.subtitle)}</p>
          </div>
          <span class="text-espresso-muted group-hover:text-terracotta font-bold text-base leading-none transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            ↗
          </span>
        </div>
      </article>
    `;
  }).join('');
}

function renderRibbon() {
  const track = document.getElementById('horizontal-scroll-track');
  if (!track) return;
  const photos = getPhotos();

  if (!photos.length) {
    track.innerHTML = [1, 2, 3, 4, 5].map((n) => `
      <div class="shrink-0 w-64 sm:w-72 rounded-3xl overflow-hidden border border-espresso/10 bg-alabaster-card">
        <div class="h-64 w-full bg-alabaster-warm flex flex-col items-center justify-center p-4 text-center">
          <span class="px-2.5 py-0.5 rounded-full bg-alabaster-card text-espresso text-[10px] font-mono font-bold border border-espresso/10">Photo Slot 0${n}</span>
          <span class="text-[11px] text-espresso-muted mt-2">Upload photo to populate strip</span>
        </div>
        <div class="p-4">
          <span class="text-[10px] uppercase tracking-wider text-terracotta-dark font-bold">Collection Frame</span>
          <p class="font-display font-bold text-sm text-espresso mt-0.5">Empty Photo Slot 0${n}</p>
        </div>
      </div>
    `).join('');
    return;
  }

  const recent = [...photos].reverse().slice(0, 12);
  track.innerHTML = recent.map((p) => `
    <div class="shrink-0 w-64 sm:w-72 rounded-3xl overflow-hidden border border-espresso/10 bg-alabaster-card cursor-pointer" onclick="openLightboxById('${esc(p.id)}')">
      <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" class="w-full h-64 object-cover" />
      <div class="p-4">
        <span class="text-[10px] uppercase tracking-wider text-terracotta-dark font-bold">${esc(p.categoryLabel)}</span>
        <p class="font-display font-bold text-sm text-espresso mt-0.5">${esc(p.title)}</p>
      </div>
    </div>`).join('');
}

/* Lightbox */
let lightboxIndex = 0;
function showLightbox() {
  const p = STUDIO_STATE.visible[lightboxIndex];
  if (!p) return;
  document.getElementById('lightbox-img').src = p.src;
  document.getElementById('lightbox-title').textContent = p.title;
  document.getElementById('lightbox-meta').textContent = p.categoryLabel;
  const m = document.getElementById('lightbox-modal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}
function openLightbox(i) { lightboxIndex = i; showLightbox(); }
function openLightboxById(id) {
  STUDIO_STATE.visible = getPhotos();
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
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') navigateLightbox(-1);
  if (e.key === 'ArrowRight') navigateLightbox(1);
});
