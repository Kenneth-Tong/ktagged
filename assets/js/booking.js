/* Booking form handler */
function submitBookingForm(event) {
  event.preventDefault();
  const status = document.getElementById('booking-status');
  if (status) {
    status.textContent = 'Thank you — your session request has been noted.';
    status.classList.remove('hidden');
  }
  event.target.reset();
}
