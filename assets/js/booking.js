function toggleFaq(index) {
  const body = document.getElementById(`faq-body-${index}`);
  const icon = document.getElementById(`faq-icon-${index}`);
  if (!body || !icon) return;
  const isHidden = body.classList.contains('hidden');
  body.classList.toggle('hidden');
  icon.textContent = isHidden ? '−' : '+';
}

function handleBookingSubmit(event) {
  event.preventDefault();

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
    submittedAt: new Date().toLocaleDateString()
  };

  STUDIO_STATE.inquiries.unshift(bookingRecord);
  try {
    localStorage.setItem('ktagged_inquiries_v2', JSON.stringify(STUDIO_STATE.inquiries));
  } catch (e) {}

  document.getElementById('receipt-id').textContent = refId;
  document.getElementById('receipt-name').textContent = `${name} (${email})`;
  document.getElementById('receipt-contact').textContent = contact;
  document.getElementById('receipt-type').textContent = type;
  document.getElementById('receipt-date').textContent = date;
  document.getElementById('receipt-location').textContent = location;

  document.getElementById('booking-form').classList.add('hidden');
  document.getElementById('booking-confirmation').classList.remove('hidden');

  updateInquiryUI();
}

function resetBookingForm() {
  document.getElementById('booking-form').reset();
  document.getElementById('booking-confirmation').classList.add('hidden');
  document.getElementById('booking-form').classList.remove('hidden');
}

function updateInquiryUI() {
  const { inquiries } = STUDIO_STATE;
  const badge = document.getElementById('inquiry-badge');
  if (badge) badge.textContent = inquiries.length;

  const list = document.getElementById('inquiries-list');
  if (!list) return;

  if (inquiries.length === 0) {
    list.innerHTML = `
      <div class="p-6 rounded-3xl bg-alabaster border border-espresso/10 text-center">
        <p class="text-sm font-medium text-espresso">No session inquiries submitted yet.</p>
        <p class="text-xs text-espresso-muted mt-1">Completed booking forms will appear here with their unique reference ID.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = inquiries.map(item => `
    <div class="p-5 rounded-3xl bg-alabaster border border-espresso/10 space-y-2">
      <div class="flex items-center justify-between">
        <span class="font-mono text-xs font-bold text-terracotta-dark bg-terracotta-soft px-3 py-0.5 rounded-full">${item.refId}</span>
        <span class="text-[11px] text-espresso-muted">${item.submittedAt}</span>
      </div>
      <h4 class="font-display font-bold text-sm text-espresso">${item.type}</h4>
      <p class="text-xs text-espresso font-medium">${item.name} • ${item.email}</p>
      <p class="text-xs text-espresso-muted">Date: ${item.date} • ${item.location}</p>
      ${item.notes ? `<p class="text-xs text-espresso-muted italic pt-1.5 border-t border-espresso/10">"${item.notes}"</p>` : ''}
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
