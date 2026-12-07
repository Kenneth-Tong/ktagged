const STUDIO_INQUIRY_EMAIL = 'ktong2233@gmail.com';
const STUDIO_INQUIRY_ENDPOINT = `https://formsubmit.co/ajax/${STUDIO_INQUIRY_EMAIL}`;

function toggleFaq(num) {
  const body = document.getElementById(`faq-body-${num}`);
  const icon = document.getElementById(`faq-icon-${num}`);
  if (!body || !icon) return;
  const isHidden = body.classList.contains('hidden');
  body.classList.toggle('hidden', !isHidden);
  icon.textContent = isHidden ? '−' : '+';
}

async function sendInquiryEmail(record) {
  const response = await fetch(STUDIO_INQUIRY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      _subject: `New K.Tagged Inquiry (${record.refId}) — ${record.name}`,
      _template: 'table',
      _captcha: 'false',
      Reference_ID: record.refId,
      Client_Name: record.name,
      Client_Email: record.email,
      Phone_or_Instagram: record.contact,
      Session_Category: record.type,
      Preferred_Date: record.date,
      Preferred_Location: record.location,
      Notes: record.notes || 'None',
      Submitted_At: record.submittedAt
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json().catch(() => ({}));
  if (data.success === false) {
    throw new Error(data.message || 'Submission rejected');
  }
  return data;
}

async function handleBookingSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;
  const originalText = submitBtn ? submitBtn.textContent : 'Submit Session Inquiry';

  const name = (document.getElementById('book-name')?.value || '').trim();
  const email = (document.getElementById('book-email')?.value || '').trim();
  const contact = (document.getElementById('book-contact')?.value || '').trim() || 'Provided via email';
  const type = (document.getElementById('book-type')?.value || '').trim();
  const date = (document.getElementById('book-date')?.value || '').trim();
  const location = (document.getElementById('book-location')?.value || '').trim();
  const notes = (document.getElementById('book-notes')?.value || '').trim();

  if (!name || !email || !date) return;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending to ktong2233@gmail.com...';
  }

  const refId = 'KT-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900);
  const record = {
    refId,
    name,
    email,
    contact,
    type,
    date,
    location,
    notes,
    recipient: STUDIO_INQUIRY_EMAIL,
    submittedAt: new Date().toLocaleString()
  };

  if (typeof STUDIO_STATE !== 'undefined' && Array.isArray(STUDIO_STATE.inquiries)) {
    STUDIO_STATE.inquiries.unshift(record);
    try {
      localStorage.setItem('ktagged_inquiries_v2', JSON.stringify(STUDIO_STATE.inquiries));
    } catch (e) {}
  }

  let statusMessage = `Sent to ${STUDIO_INQUIRY_EMAIL}.`;
  try {
    await sendInquiryEmail(record);
  } catch (err) {
    statusMessage = `Logged locally. First time on this site/email? Open ${STUDIO_INQUIRY_EMAIL} to confirm FormSubmit activation or check your connection.`;
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('receipt-id', refId);
  setText('receipt-name', `${name} (${email})`);
  setText('receipt-contact', contact);
  setText('receipt-type', type);
  setText('receipt-date', date);
  setText('receipt-location', location);
  setText('receipt-email-status', statusMessage);

  if (form) form.classList.add('hidden');
  const conf = document.getElementById('booking-confirmation');
  if (conf) conf.classList.remove('hidden');

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }

  if (typeof updateInquiryUI === 'function') {
    updateInquiryUI();
  }
}

function resetBookingForm() {
  const form = document.getElementById('booking-form');
  const conf = document.getElementById('booking-confirmation');
  if (form) {
    form.reset();
    form.classList.remove('hidden');
  }
  if (conf) conf.classList.add('hidden');
}

function updateInquiryUI() {
  if (typeof STUDIO_STATE === 'undefined') return;
  const { inquiries = [] } = STUDIO_STATE;
  const list = document.getElementById('inquiries-list');
  if (!list) return;

  if (inquiries.length === 0) {
    list.innerHTML = `
      <div class="p-6 rounded-3xl bg-sage border border-sage-border text-center">
        <p class="text-sm font-medium text-forest">No session inquiries submitted yet.</p>
        <p class="text-xs text-forest-muted mt-1">Inquiries are sent to ${STUDIO_INQUIRY_EMAIL}.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = inquiries.map((item) => `
    <div class="p-5 rounded-3xl bg-sage border border-sage-border space-y-2">
      <div class="flex items-center justify-between">
        <span class="font-mono text-xs font-bold text-forest-accent bg-sage-tint px-3 py-0.5 rounded-full">${item.refId}</span>
        <span class="text-[11px] text-forest-muted">${item.submittedAt}</span>
      </div>
      <h4 class="font-display font-bold text-sm text-forest">${item.type}</h4>
      <p class="text-xs text-forest font-medium">${item.name} • ${item.email}</p>
      <p class="text-xs text-forest-muted">Date: ${item.date} • ${item.location}</p>
      ${item.notes ? `<p class="text-xs text-forest-muted italic pt-1.5 border-t border-sage-border">"${item.notes}"</p>` : ''}
    </div>
  `).join('');
}

function toggleInquiriesDrawer(show) {
  const drawer = document.getElementById('inquiries-drawer');
  if (!drawer) return;
  if (show) {
    updateInquiryUI();
    drawer.classList.remove('hidden');
    drawer.classList.add('flex');
  } else {
    drawer.classList.add('hidden');
    drawer.classList.remove('flex');
  }
}