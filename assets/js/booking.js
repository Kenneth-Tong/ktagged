function toggleFaq(num) {
  const body = document.getElementById(`faq-body-${num}`);
  const icon = document.getElementById(`faq-icon-${num}`);
  if (!body || !icon) return;
  const isHidden = body.classList.contains('hidden');
  if (isHidden) {
    body.classList.remove('hidden');
    icon.textContent = '−';
  } else {
    body.classList.add('hidden');
    icon.textContent = '+';
  }
}

async function handleBookingSubmit(event) {
  event.preventDefault();

  const name = (document.getElementById('book-name')?.value || '').trim();
  const email = (document.getElementById('book-email')?.value || '').trim();
  const contact = (document.getElementById('book-contact')?.value || '').trim();
  const type = (document.getElementById('book-type')?.value || '').trim();
  const date = (document.getElementById('book-date')?.value || '').trim();
  const location = (document.getElementById('book-location')?.value || '').trim();
  const notes = (document.getElementById('book-notes')?.value || '').trim();

  if (!name || !email || !date) return;

  const submitBtn = event.target.querySelector('button[type="submit"]');
  const origBtnText = submitBtn ? submitBtn.textContent : 'Submit Session Inquiry';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending Inquiry...';
  }

  const refId = `KT-${Date.now().toString().slice(-6)}`;
  const payload = {
    _subject: `New K.Tagged Booking Inquiry (${refId}) — ${name}`,
    _template: 'table',
    _captcha: 'false',
    Reference_ID: refId,
    Client_Name: name,
    Client_Email: email,
    Contact: contact || 'Not provided',
    Session_Category: type,
    Preferred_Date: date,
    Preferred_Location: location,
    Notes: notes || 'None'
  };

  let sentBackend = false;
  try {
    const res = await fetch('https://formsubmit.co/ajax/ktong2233@gmail.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      sentBackend = data.success !== false;
    }
  } catch (err) {
    sentBackend = false;
  }

  // Log inquiry locally as backup
  try {
    const existing = JSON.parse(localStorage.getItem('ktagged_inquiries_v1') || '[]');
    existing.unshift({
      refId,
      name,
      email,
      contact,
      type,
      date,
      location,
      notes,
      sentBackend,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem('ktagged_inquiries_v1', JSON.stringify(existing));
  } catch (e) {}

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('receipt-id', refId);
  setText('receipt-name', `${name} (${email})`);
  setText('receipt-contact', contact || 'Not provided');
  setText('receipt-type', type);
  setText('receipt-date', date);
  setText('receipt-location', location);

  const statusNote = document.getElementById('receipt-backend-status');
  if (statusNote) {
    statusNote.textContent = sentBackend
      ? 'Delivered to ktong2233@gmail.com via backend email service.'
      : 'Submitted — if this is your first time using FormSubmit on this domain, check ktong2233@gmail.com once to activate/confirm.';
  }

  const formEl = document.getElementById('booking-form');
  const confEl = document.getElementById('booking-confirmation');
  if (formEl) formEl.classList.add('hidden');
  if (confEl) confEl.classList.remove('hidden');

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = origBtnText;
  }
}

function resetBookingForm() {
  const formEl = document.getElementById('booking-form');
  const confEl = document.getElementById('booking-confirmation');
  if (formEl) {
    formEl.reset();
    formEl.classList.remove('hidden');
  }
  if (confEl) {
    confEl.classList.add('hidden');
  }
}
