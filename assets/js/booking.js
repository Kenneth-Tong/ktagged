/* Booking inquiry form, receipts & FAQ accordion */
const STUDIO_INQUIRIES = [];

function handleBookingSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('book-name')?.value.trim() || '';
  const email = document.getElementById('book-email')?.value.trim() || '';
  const contact = document.getElementById('book-contact')?.value.trim() || email;
  const sessionType = document.getElementById('book-type')?.value || '';
  const date = document.getElementById('book-date')?.value || '';
  const location = document.getElementById('book-location')?.value || '';
  const notes = document.getElementById('book-notes')?.value.trim() || '';

  const refId = 'KT-' + Math.floor(100000 + Math.random() * 900000);
  STUDIO_INQUIRIES.unshift({ refId, name, email, contact, sessionType, date, location, notes });

  const form = document.getElementById('booking-form');
  const conf = document.getElementById('booking-confirmation');
  if (form) form.classList.add('hidden');
  if (conf) conf.classList.remove('hidden');

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt('receipt-id', refId);
  setTxt('receipt-name', name);
  setTxt('receipt-contact', `${email}${contact && contact !== email ? ' • ' + contact : ''}`);
  setTxt('receipt-type', sessionType);
  setTxt('receipt-date', date);
  setTxt('receipt-location', location);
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

function toggleFaq(num) {
  const body = document.getElementById(`faq-body-${num}`);
  const icon = document.getElementById(`faq-icon-${num}`);
  if (!body) return;
  const isHidden = body.classList.toggle('hidden');
  if (icon) icon.textContent = isHidden ? '+' : '−';
}

function toggleInquiriesDrawer(open) {
  const drawer = document.getElementById('inquiries-drawer');
  if (!drawer) return;
  if (open) {
    drawer.classList.remove('hidden');
    drawer.classList.add('flex');
  } else {
    drawer.classList.add('hidden');
    drawer.classList.remove('flex');
  }
}
