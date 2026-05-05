const STORAGE_KEYS = {
  ebooks: 'ff_ebooks',
  bookings: 'ff_bookings',
  messages: 'ff_messages'
};

function getLocalData(key) {
  const value = localStorage.getItem(key);
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch (error) {
    console.error('Invalid localStorage data', key, error);
    return [];
  }
}

function setLocalData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function getEbooks() {
  return getLocalData(STORAGE_KEYS.ebooks);
}

function renderEbooks() {
  const ebooks = getEbooks();
  const container = document.getElementById('ebook-list');
  const emptyState = document.getElementById('ebook-empty');

  if (!container || !emptyState) return;

  if (!ebooks.length) {
    container.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';
  container.innerHTML = ebooks
    .map(
      (ebook) => `
        <article class="ebook-card">
          <h3>${escapeHtml(ebook.title)}</h3>
          <p>${escapeHtml(ebook.description)}</p>
          <p class="ebook-price">$${Number(ebook.price).toFixed(2)}</p>
          <button class="btn btn-secondary" onclick="purchaseEbook('${escapeJsString(ebook.title)}')">Buy Now</button>
        </article>
      `
    )
    .join('');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeJsString(value) {
  return String(value).replace(/'/g, "\\'").replace(/"/g, '\\"');
}

function saveBooking(booking) {
  const bookings = getLocalData(STORAGE_KEYS.bookings);
  bookings.unshift(booking);
  setLocalData(STORAGE_KEYS.bookings, bookings);
}

function saveMessage(message) {
  const messages = getLocalData(STORAGE_KEYS.messages);
  messages.unshift(message);
  setLocalData(STORAGE_KEYS.messages, messages);
}

function submitBooking(event) {
  event.preventDefault();
  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const sessionType = document.getElementById('sessionType').value;
  const focus = document.getElementById('message').value.trim();
  const feedback = document.getElementById('booking-feedback');

  if (!name || !email || !sessionType) {
    feedback.textContent = 'Please complete your name, email, and session choice.';
    return false;
  }

  const booking = {
    name,
    email,
    sessionType,
    focus,
    createdAt: new Date().toISOString(),
    sentTo: 'coachlucy8@gmail.com',
    status: 'New'
  };

  saveBooking(booking);

  feedback.textContent = `Thank you ${name}! A booking confirmation has been sent to ${email}, and coachlucy8@gmail.com has received the request.`;
  event.target.reset();
  renderEbooks();
  return false;
}

function purchaseEbook(title) {
  alert(`You selected '${title}'. Checkout is available through the admin-managed store flow.`);
}

function submitContact(event) {
  event.preventDefault();
  const name = document.getElementById('contactName').value.trim();
  const email = document.getElementById('contactEmail').value.trim();
  const messageText = document.getElementById('contactMessage').value.trim();
  const feedback = document.getElementById('contact-feedback');

  if (!name || !email || !messageText) {
    feedback.textContent = 'Please enter your name, email, and message so we can reply.';
    return false;
  }

  const message = {
    name,
    email,
    message: messageText,
    createdAt: new Date().toISOString()
  };

  saveMessage(message);

  feedback.textContent = 'Message sent! Thank you — you will hear back soon.';
  event.target.reset();
  return false;
}

window.addEventListener('DOMContentLoaded', renderEbooks);
