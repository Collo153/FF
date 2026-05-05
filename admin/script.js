const STORAGE_KEYS = {
  ebooks: 'ff_ebooks',
  bookings: 'ff_bookings',
  messages: 'ff_messages'
};

function getStorage(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function setStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

function renderBookings() {
  const bookings = getStorage(STORAGE_KEYS.bookings);
  const container = document.getElementById('booking-list');
  if (!container) return;

  if (!bookings.length) {
    container.innerHTML = '<div class="empty-state">No bookings yet.</div>';
    return;
  }

  container.innerHTML = bookings
    .map(
      (booking) => `
        <div class="admin-item">
          <strong>${escapeHtml(booking.name)} — ${escapeHtml(booking.sessionType)}</strong>
          <div class="item-row">
            <span>Email: ${escapeHtml(booking.email)}</span>
            <span>Status: ${escapeHtml(booking.status || 'New')}</span>
            <span>Requested: ${formatTime(booking.createdAt)}</span>
          </div>
          <p>${escapeHtml(booking.focus)}</p>
        </div>
      `
    )
    .join('');
}

function renderMessages() {
  const messages = getStorage(STORAGE_KEYS.messages);
  const container = document.getElementById('message-list');
  if (!container) return;

  if (!messages.length) {
    container.innerHTML = '<div class="empty-state">No messages yet.</div>';
    return;
  }

  container.innerHTML = messages
    .map(
      (item, index) => `
        <div class="admin-item">
          <strong>${escapeHtml(item.name)}</strong>
          <div class="item-row">
            <span>${escapeHtml(item.email)}</span>
            <span>${formatTime(item.createdAt)}</span>
          </div>
          <p>${escapeHtml(item.message)}</p>
          <div class="ebook-row-controls">
            <button class="btn btn-secondary" type="button" onclick="deleteMessage(${index})">Delete Message</button>
          </div>
        </div>
      `
    )
    .join('');
}

function renderEbookTable() {
  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  const container = document.getElementById('ebook-table');
  if (!container) return;

  if (!ebooks.length) {
    container.innerHTML = '<div class="empty-state">No eBooks configured yet.</div>';
    return;
  }

  container.innerHTML = ebooks
    .map(
      (ebook, index) => `
        <div class="ebook-row" data-index="${index}">
          <label>Title</label>
          <input class="ebook-title" type="text" value="${escapeHtml(ebook.title)}" />
          <label>Description</label>
          <textarea class="ebook-description">${escapeHtml(ebook.description)}</textarea>
          <label>Price</label>
          <input class="ebook-price" type="number" min="0" step="0.01" value="${escapeHtml(ebook.price)}" />
          <div class="ebook-row-controls">
            <button class="btn btn-primary" type="button" onclick="saveEbook(${index})">Save</button>
            <button class="btn btn-secondary" type="button" onclick="deleteEbook(${index})">Delete</button>
          </div>
        </div>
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

function addEbook(event) {
  event.preventDefault();
  const title = document.getElementById('ebook-title').value.trim();
  const description = document.getElementById('ebook-description').value.trim();
  const price = document.getElementById('ebook-price').value.trim();

  if (!title || !description || !price) return;

  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  ebooks.unshift({ title, description, price: Number(price).toFixed(2) });
  setStorage(STORAGE_KEYS.ebooks, ebooks);

  document.getElementById('ebook-form').reset();
  renderEbookTable();
}

function saveEbook(index) {
  const row = document.querySelector(`.ebook-row[data-index="${index}"]`);
  if (!row) return;

  const title = row.querySelector('.ebook-title').value.trim();
  const description = row.querySelector('.ebook-description').value.trim();
  const price = row.querySelector('.ebook-price').value.trim();

  if (!title || !description || !price) return;

  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  ebooks[index] = { title, description, price: Number(price).toFixed(2) };
  setStorage(STORAGE_KEYS.ebooks, ebooks);
  renderEbookTable();
}

function deleteEbook(index) {
  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  ebooks.splice(index, 1);
  setStorage(STORAGE_KEYS.ebooks, ebooks);
  renderEbookTable();
}

function deleteMessage(index) {
  const messages = getStorage(STORAGE_KEYS.messages);
  messages.splice(index, 1);
  setStorage(STORAGE_KEYS.messages, messages);
  renderMessages();
}

function initAdmin() {
  renderBookings();
  renderMessages();
  renderEbookTable();
  const form = document.getElementById('ebook-form');
  if (form) form.addEventListener('submit', addEbook);
}

window.addEventListener('DOMContentLoaded', initAdmin);
