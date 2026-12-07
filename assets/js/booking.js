/* ==========================================================================
   Booking form + inquiry email
   Every submitted inquiry is emailed to INQUIRY_EMAIL through FormSubmit.
   (One-time setup: the FIRST submission makes FormSubmit email you an
   activation link — click it once and emails flow from then on.)
   ========================================================================== */

const INQUIRY_EMAIL = 'ktong2233@gmail.com';
// After activating, FormSubmit gives you a private token address (in the activation
// email / dashboard). Paste that token here to stop showing your email in the page source:
//   const FORM_TARGET = 'a1b2c3d4e5f6...';
const FORM_TARGET = INQUIRY_EMAIL;
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${FORM_TARGET}`;
const INQUIRY_STORAGE_KEY = 'ktagged_inquiries_v2';

// OPTIONAL backup sender (no activation step): get a free access key at https://web3forms.com
// (enter ktong2233@gmail.com, the key is emailed instantly) and paste it between the quotes.
// If both are set, each inquiry is tried with FormSubmit first, then Web3Forms.
const WEB3FORMS_KEY = '';

// While setting things up, show the reason a send failed under the receipt (small grey text).
// Set to false once emails are arriving.
const SHOW_FAILURE_DETAILS = true;
let LAST_DELIVERY_ERROR = '';

/* ---- Booking date: no past dates ---------------------------------------- */
function localISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function setupBookingDate() {
  const input = document.getElementById('book-date');
  if (!input) return;
  const today = localISODate(new Date());
  input.min = today;                       // greys out past days in the date picker
  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  if (!input.value || input.value < today) input.value = localISODate(soon);
}

async function sendViaFormSubmit(payload) {
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    const ok = res.ok && String(data.success).toLowerCase() === 'true';
    if (!ok) {
      console.warn('[inquiry] FormSubmit did not deliver:', res.status, data);
      LAST_DELIVERY_ERROR = `FormSubmit (${res.status}): ${data.message || JSON.stringify(data) || 'no message'}`;
    }
    return ok;
  } catch (err) {
    console.warn('[inquiry] FormSubmit request failed:', err);
    LAST_DELIVERY_ERROR = `FormSubmit request was blocked or offline: ${err && err.message ? err.message : err}`;
    return false;
  }
}

async function sendViaWeb3Forms(payload, refId) {
  if (!WEB3FORMS_KEY) return false;
  try {
    const lines = Object.entries(payload)
      .filter(([k]) => !k.startsWith('_') && k !== 'name' && k !== 'email')
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`);
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: payload._subject,
        from_name: 'K.Tagged Website',
        name: payload.name,
        email: payload.email,
        message: lines.join('\n')
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!data.success) {
      console.warn('[inquiry] Web3Forms did not deliver:', res.status, data);
      LAST_DELIVERY_ERROR += ` | Web3Forms (${res.status}): ${data.message || 'no message'}`;
    }
    return Boolean(data.success);
  } catch (err) {
    console.warn('[inquiry] Web3Forms request failed:', err);
    LAST_DELIVERY_ERROR += ` | Web3Forms request failed: ${err && err.message ? err.message : err}`;
    return false;
  }
}

function toggleFaq(num) {
  const body = document.getElementById(`faq-body-${num}`);
  const icon = document.getElementById(`faq-icon-${num}`);
  if (!body || !icon) return;
  const isHidden = body.classList.contains('hidden');
  body.classList.toggle('hidden', !isHidden);
  icon.textContent = isHidden ? '−' : '+';
}

/* ---- Inquiry log drawer (these two were missing and broke initApp) ----- */
function toggleInquiriesDrawer(show) {
  const drawer = document.getElementById('inquiries-drawer');
  if (!drawer) return;
  const open = typeof show === 'boolean' ? show : drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden', !open);
  drawer.classList.toggle('flex', open);
  if (open) updateInquiryUI();
}

function updateInquiryUI() {
  const list = document.getElementById('inquiries-list');
  const inquiries = (typeof STUDIO_STATE !== 'undefined' ? STUDIO_STATE.inquiries : []) || [];
  const badge = document.getElementById('inquiry-count');
  if (badge) badge.textContent = String(inquiries.length);
  if (!list) return;
  const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!inquiries.length) {
    list.innerHTML = '<p class="text-sm text-forest-muted">No inquiries submitted from this browser yet.</p>';
    return;
  }
  list.innerHTML = inquiries.map((q) => `
    <div class="p-4 rounded-2xl border border-sage-border bg-sage">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-mono font-bold text-forest-accent">${e(q.refId)}</span>
        <span class="text-[10px] text-forest-muted">${e(q.sentBackend ? 'Emailed' : 'Not emailed')}</span>
      </div>
      <p class="font-display font-bold text-sm text-forest mt-1">${e(q.type)} — ${e(q.date)}</p>
      <p class="text-xs text-forest-muted mt-0.5">${e(q.name)} · ${e(q.email)}</p>
    </div>`).join('');
}

function saveInquiryLocally(record) {
  try {
    const existing = JSON.parse(localStorage.getItem(INQUIRY_STORAGE_KEY) || '[]');
    existing.unshift(record);
    localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(existing));
    if (typeof STUDIO_STATE !== 'undefined') STUDIO_STATE.inquiries = existing;
  } catch (err) { /* storage blocked — fine, email is the real record */ }
}

/* ---- Submit ------------------------------------------------------------ */
async function handleBookingSubmit(event) {
  event.preventDefault();

  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const name = val('book-name');
  const email = val('book-email');
  const contact = val('book-contact');
  const type = val('book-type');
  const date = val('book-date');
  const location = val('book-location');
  const notes = val('book-notes');

  if (!name || !email || !date) return;

  const dateEl = document.getElementById('book-date');
  if (date < localISODate(new Date())) {
    if (dateEl) {
      dateEl.setCustomValidity('Please choose today or a future date.');
      dateEl.reportValidity();
      dateEl.addEventListener('input', () => dateEl.setCustomValidity(''), { once: true });
    }
    return;
  }

  const submitBtn = event.target.querySelector('button[type="submit"]');
  const origBtnText = submitBtn ? submitBtn.textContent : 'Submit Session Inquiry';
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending Inquiry...'; }

  const refId = `KT-${Date.now().toString().slice(-6)}`;
  const payload = {
    // FormSubmit options
    _subject: `New K.Tagged Booking Inquiry (${refId}) — ${name}`,
    _template: 'table',
    _captcha: 'false',
    _honey: '',            // spam trap: real visitors leave it empty
    // Standard fields (FormSubmit uses "email" as the Reply-To, so you can reply directly)
    name,
    email,
    // The inquiry itself
    Reference_ID: refId,
    Session_Category: type,
    Preferred_Date: date,
    Preferred_Location: location || 'Not specified',
    Contact: contact || 'Not provided',
    Notes: notes || 'None'
  };

  LAST_DELIVERY_ERROR = '';
  let sentBackend = await sendViaFormSubmit(payload);
  if (!sentBackend) sentBackend = await sendViaWeb3Forms(payload, refId);

  saveInquiryLocally({ refId, name, email, contact, type, date, location, notes, sentBackend, createdAt: new Date().toISOString() });
  updateInquiryUI();

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText('receipt-id', refId);
  setText('receipt-name', `${name} (${email})`);
  setText('receipt-contact', contact || 'Not provided');
  setText('receipt-type', type);
  setText('receipt-date', date);
  setText('receipt-location', location);

  const statusNote = document.getElementById('receipt-backend-status');
  if (statusNote) {
    if (sentBackend) {
      statusNote.textContent = 'Your inquiry was sent — we\u2019ll reply to your email soon.';
    } else {
      // Don't pretend it worked: give the visitor a one-click way to send it themselves.
      const body = [
        `Reference: ${refId}`, `Name: ${name}`, `Email: ${email}`, `Contact: ${contact || 'Not provided'}`,
        `Session: ${type}`, `Preferred date: ${date}`, `Location: ${location || 'Not specified'}`, '', `Notes: ${notes || 'None'}`
      ].join('\n');
      const href = `mailto:${INQUIRY_EMAIL}?subject=${encodeURIComponent(`Booking Inquiry ${refId} — ${name}`)}&body=${encodeURIComponent(body)}`;
      statusNote.innerHTML = '';
      statusNote.append('We couldn\u2019t send this automatically. ');
      const a = document.createElement('a');
      a.href = href;
      a.className = 'underline font-semibold';
      a.textContent = 'Click here to email your inquiry directly.';
      statusNote.append(a);
      if (SHOW_FAILURE_DETAILS && LAST_DELIVERY_ERROR) {
        const detail = document.createElement('span');
        detail.className = 'block mt-2 text-[11px] text-forest-muted/80 font-mono break-words';
        detail.textContent = `Details: ${LAST_DELIVERY_ERROR}`;
        statusNote.append(detail);
      }
    }
  }

  document.getElementById('booking-form')?.classList.add('hidden');
  document.getElementById('booking-confirmation')?.classList.remove('hidden');

  if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
}

function resetBookingForm() {
  const formEl = document.getElementById('booking-form');
  const confEl = document.getElementById('booking-confirmation');
  if (formEl) { formEl.reset(); formEl.classList.remove('hidden'); }
  if (confEl) confEl.classList.add('hidden');
}
