// Gallery driven entirely by window.PORTFOLIO_ITEMS (generated from folders).
const STUDIO_STATE = { photos: [], inquiries: [], filter: 'all', visible: [] };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function getPhotos() {
  return Array.isArray(window.PORTFOLIO_ITEMS) ? window.PORTFOLIO_ITEMS : [];
}

function getCategories() {
  const seen = new Map();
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
    grid.innerHTML = '<p class="text-espresso-muted text-sm py-12">New work is on the way. Check back soon.</p>';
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

function renderRibbon() {
  const track = document.getElementById('horizontal-scroll-track');
  const photos = getPhotos();
  if (!track || !photos.length) return; // keep placeholder frames until real photos exist
  // newest-looking first: last files in each folder, mixed across categories
  const recent = [...photos].reverse().slice(0, 8);
  track.innerHTML = recent.map((p) => `
    <div class="shrink-0 w-64 sm:w-72 rounded-3xl overflow-hidden border border-white/10 bg-white/5 cursor-pointer" onclick="openLightboxById('${esc(p.id)}')">
      <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" class="w-full h-72 object-cover" />
      <div class="p-4">
        <span class="text-[10px] uppercase tracking-wider text-gold font-bold">${esc(p.categoryLabel)}</span>
        <p class="font-display font-bold text-sm text-alabaster mt-0.5">${esc(p.title)}</p>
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
