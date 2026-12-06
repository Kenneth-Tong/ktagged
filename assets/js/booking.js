function toggleFaq(index) {
  const body = document.getElementById(`faq-body-${index}`);
  const icon = document.getElementById(`faq-icon-${index}`);
  if (!body || !icon) return;
  const isHidden = body.classList.contains('hidden');
  body.classList.toggle('hidden');
  icon.textContent = isHidden ? '−' : '+';
}

const STUDIO_INQUIRY_RECIPIENT = 'ktong2233@gmail.com';
const STUDIO_INQUIRY_ENDPOINT = `https://formsubmit.co/ajax/${STUDIO_INQUIRY_RECIPIENT}`;

async function sendInquiryToBackendEmail(bookingRecord) {
  const response = await fetch(STUDIO_INQUIRY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      _subject: `K.Tagged Session Inquiry [${bookingRecord.refId}] — ${bookingRecord.type}`,
      _template: 'table',
      reference_id: bookingRecord.refId,
      name: bookingRecord.name,
      email: bookingRecord.email,
      contact: bookingRecord.contact,
      session_category: bookingRecord.type,
      preferred_date: bookingRecord.date,
      preferred_location: bookingRecord.location,
      notes: bookingRecord.notes || 'None',
      submitted_at: bookingRecord.submittedAt
    })
  });

  if (!response.ok) {
    throw new Error(`Email endpoint returned status ${response.status}`);
  }
  return response.json();
}

async function handleBookingSubmit(event) {
  event.preventDefault();

  const submitBtn = event.target.querySelector('button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.textContent : 'Submit Session Inquiry';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending Inquiry...';
  }

  const name = document.getElementById('book-name').value.trim();
  const email = document.getElementById('book-email').value.trim();
  const contact = document.getElementById('book-contact').value.trim() || 'Provided via email';
  const type = document.getElementById('book-type').value;
  const date = document.getElementById('book-date').value;
  const location = document.getElementById('book-location').value;
  const notes = document.getElementById('book-notes').value.trim();

  const refId = 'KT-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900);

  const bookingRecord = {
    refId,
    name,
    email,
    contact,
    type,
    date,
    location,
    notes,
    recipient: STUDIO_INQUIRY_RECIPIENT,
    submittedAt: new Date().toLocaleDateString()
  };

  STUDIO_STATE.inquiries.unshift(bookingRecord);
  try {
    localStorage.setItem('ktagged_inquiries_v2', JSON.stringify(STUDIO_STATE.inquiries));
  } catch (e) {}

  let deliveryStatus = `Dispatched to ${STUDIO_INQUIRY_RECIPIENT}`;
  try {
    await sendInquiryToBackendEmail(bookingRecord);
  } catch (err) {
    deliveryStatus = `Queued for ${STUDIO_INQUIRY_RECIPIENT} (check FormSubmit activation or network connection)`;
  }

  document.getElementById('receipt-id').textContent = refId;
  document.getElementById('receipt-name').textContent = `${name} (${email})`;
  document.getElementById('receipt-contact').textContent = contact;
  document.getElementById('receipt-type').textContent = type;
  document.getElementById('receipt-date').textContent = date;
  document.getElementById('receipt-location').textContent = `${location} • ${deliveryStatus}`;

  document.getElementById('booking-form').classList.add('hidden');
  document.getElementById('booking-confirmation').classList.remove('hidden');

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = originalBtnText;
  }

  updateInquiryUI();
}

function resetBookingForm() {
  document.getElementById('booking-form').reset();
  document.getElementById('booking-confirmation').classList.add('hidden');
  document.getElementById('booking-form').classList.remove('hidden');
}

function updateInquiryUI() {
  const { inquiries } = STUDIO_STATE;
  const list = document.getElementById('inquiries-list');
  if (!list) return;

  if (inquiries.length === 0) {
    list.innerHTML = `
      <div class="p-6 rounded-3xl bg-sage border border-sage-border text-center">
        <p class="text-sm font-medium text-forest">No session inquiries submitted yet.</p>
        <p class="text-xs text-forest-muted mt-1">Completed booking forms are sent to ${STUDIO_INQUIRY_RECIPIENT}.</p>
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
