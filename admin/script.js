const STORAGE_KEYS = {
  ebooks: 'ff_ebooks',
  bookings: 'ff_bookings',
  messages: 'ff_messages'
};

const API_BASE = '/api';
const ADMIN_TOKEN_KEY = 'ff_admin_token';

function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

function setAdminToken(token) {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

function clearAdminToken() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

function getAuthHeaders() {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const body = await response.text();
    const error = new Error(body || response.statusText);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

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

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function setLoginFeedback(message, isError = true) {
  const feedback = document.getElementById('login-feedback');
  if (feedback) {
    feedback.textContent = message;
    feedback.className = 'form-feedback';
    if (message) {
      feedback.classList.add(isError ? 'error' : 'success');
    }
  }
}

function showLogin() {
  document.getElementById('admin-login').style.display = 'block';
  document.getElementById('admin-content').style.display = 'none';
  document.getElementById('logout-button').style.display = 'none';
}

function showAdminContent() {
  document.getElementById('admin-login').style.display = 'none';
  document.getElementById('admin-content').style.display = 'block';
  document.getElementById('logout-button').style.display = 'inline-flex';
  setLoginFeedback('');
}

function updateLoginState() {
  if (getAdminToken()) {
    showAdminContent();
  } else {
    showLogin();
  }
}

function renderBookings(bookings) {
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
            <span>Requested: ${formatTime(booking.createdAt)}</span>
          </div>
          <p>${escapeHtml(booking.focus)}</p>
          <div class="item-row">
            <label>Status</label>
            <select class="booking-status" onchange="updateBookingStatus('${escapeHtml(booking.id)}', this.value)">
              ${['New', 'Confirmed', 'Completed', 'Cancelled']
                .map(
                  (status) => `
                    <option value="${status}" ${status === (booking.status || 'New') ? 'selected' : ''}>${status}</option>
                  `
                )
                .join('')}
            </select>
          </div>
        </div>
      `
    )
    .join('');
}

function renderMessages(messages) {
  const container = document.getElementById('message-list');
  if (!container) return;

  if (!messages.length) {
    container.innerHTML = '<div class="empty-state">No messages yet.</div>';
    return;
  }

  container.innerHTML = messages
    .map(
      (item) => `
        <div class="admin-item" data-id="${escapeHtml(item.id || '')}">
          <strong>${escapeHtml(item.name)}</strong>
          <div class="item-row">
            <span>${escapeHtml(item.email)}</span>
            <span>${formatTime(item.createdAt)}</span>
          </div>
          <p>${escapeHtml(item.message)}</p>
          <div class="ebook-row-controls">
            <button class="btn btn-secondary" type="button" onclick="deleteMessage(this)">Delete Message</button>
          </div>
        </div>
      `
    )
    .join('');
}

function renderPurchases(purchases) {
  const container = document.getElementById('purchase-list');
  if (!container) return;

  if (!purchases.length) {
    container.innerHTML = '<div class="empty-state">No purchase requests yet.</div>';
    return;
  }

  container.innerHTML = purchases
    .map(
      (purchase) => `
        <div class="admin-item" data-id="${escapeHtml(purchase.id || '')}">
          <strong>${escapeHtml(purchase.ebookTitle)} — $${Number(purchase.price).toFixed(2)}</strong>
          <div class="item-row">
            <span>Buyer: ${escapeHtml(purchase.buyerName)}</span>
            <span>${escapeHtml(purchase.buyerEmail)}</span>
          </div>
          <div class="item-row">
            <span>Requested: ${formatTime(purchase.createdAt)}</span>
            <span>Status: 
              <select onchange="updatePurchaseStatus('${escapeHtml(purchase.id)}', this.value)">
                ${['New', 'Paid', 'Delivered', 'Cancelled']
                  .map(
                    (status) => `
                      <option value="${status}" ${status === (purchase.status || 'New') ? 'selected' : ''}>${status}</option>
                    `
                  )
                  .join('')}
              </select>
            </span>
          </div>
        </div>
      `
    )
    .join('');
}

function renderEbookTable(ebooks) {
  const container = document.getElementById('ebook-table');
  if (!container) return;

  if (!ebooks.length) {
    container.innerHTML = '<div class="empty-state">No eBooks configured yet.</div>';
    return;
  }

  container.innerHTML = ebooks
    .map(
      (ebook, index) => `
        <div class="ebook-row" data-id="${escapeHtml(ebook.id || '')}" data-index="${index}">
          <label>Title</label>
          <input class="ebook-title" type="text" value="${escapeHtml(ebook.title)}" />
          <label>Description</label>
          <textarea class="ebook-description">${escapeHtml(ebook.description)}</textarea>
          <label>Price</label>
          <input class="ebook-price" type="number" min="0" step="0.01" value="${escapeHtml(ebook.price)}" />
          <div class="ebook-row-controls">
            <button class="btn btn-primary" type="button" onclick="saveEbook(this)">Save</button>
            <button class="btn btn-secondary" type="button" onclick="deleteEbook(this)">Delete</button>
          </div>
        </div>
      `
    )
    .join('');
}

async function loadBookings() {
  try {
    const bookings = await apiRequest('/bookings');
    renderBookings(bookings);
    return true;
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return false;
    }
    console.warn('Booking API unavailable:', error);
    // Show demo data when backend is unavailable
    renderBookings([
      {
        id: 'demo-1',
        name: 'Sarah Johnson',
        email: 'sarah@example.com',
        phone: '+1-555-0123',
        sessionType: '1-on-1 Coaching Session',
        message: 'Looking forward to our session!',
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-2',
        name: 'Emma Davis',
        email: 'emma@example.com',
        phone: '+1-555-0456',
        sessionType: 'Group Coaching',
        message: 'Excited to join the group!',
        createdAt: new Date(Date.now() - 86400000).toISOString()
      }
    ]);
    return false;
  }
}

async function loadMessages() {
  try {
    const messages = await apiRequest('/messages');
    renderMessages(messages);
    return true;
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return false;
    }
    console.warn('Messages API unavailable:', error);
    // Show demo data when backend is unavailable
    renderMessages([
      {
        id: 'demo-msg-1',
        name: 'Lisa Chen',
        email: 'lisa@example.com',
        message: 'Hi Coach Lucy! I\'m interested in your coaching services. Could you tell me more about your programs?',
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-msg-2',
        name: 'Maria Rodriguez',
        email: 'maria@example.com',
        message: 'Thank you for the amazing session last week. I\'ve already started implementing the techniques you taught me!',
        createdAt: new Date(Date.now() - 172800000).toISOString()
      }
    ]);
    return false;
  }
}

async function loadPurchases() {
  try {
    const purchases = await apiRequest('/purchases');
    renderPurchases(purchases);
    return true;
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return false;
    }
    console.warn('Purchases API unavailable:', error);
    // Show demo data when backend is unavailable
    renderPurchases([
      {
        id: 'demo-purchase-1',
        ebookTitle: 'The Feminine Flame Guide',
        customerName: 'Jennifer Smith',
        customerEmail: 'jennifer@example.com',
        amount: 29.99,
        status: 'pending',
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-purchase-2',
        ebookTitle: 'Confidence Building Workbook',
        customerName: 'Rachel Brown',
        customerEmail: 'rachel@example.com',
        amount: 19.99,
        status: 'completed',
        createdAt: new Date(Date.now() - 432000000).toISOString()
      }
    ]);
    return false;
  }
}

async function loadEbooks() {
  try {
    const ebooks = await apiRequest('/ebooks');
    renderEbookTable(ebooks);
  } catch (error) {
    console.warn('eBook API unavailable:', error);
    // Show demo data when backend is unavailable
    renderEbookTable([
      {
        id: 'demo-ebook-1',
        title: 'The Feminine Flame Guide',
        description: 'A comprehensive guide to embracing your inner strength and feminine power.',
        price: 29.99,
        createdAt: new Date().toISOString()
      },
      {
        id: 'demo-ebook-2',
        title: 'Confidence Building Workbook',
        description: 'Interactive exercises and strategies to build unshakeable confidence.',
        price: 19.99,
        createdAt: new Date(Date.now() - 259200000).toISOString()
      }
    ]);
  }
}

async function addEbook(event) {
  event.preventDefault();
  const title = document.getElementById('ebook-title').value.trim();
  const description = document.getElementById('ebook-description').value.trim();
  const price = document.getElementById('ebook-price').value.trim();

  if (!title || !description || !price) return;

  const ebook = {
    title,
    description,
    price: Number(price).toFixed(2)
  };

  try {
    await apiRequest('/ebooks', {
      method: 'POST',
      body: JSON.stringify(ebook)
    });
    document.getElementById('ebook-form').reset();
    await loadEbooks();
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return;
    }
    console.warn('Failed to save eBook to backend:', error);
    const ebooks = getStorage(STORAGE_KEYS.ebooks);
    ebooks.unshift(ebook);
    setStorage(STORAGE_KEYS.ebooks, ebooks);
    document.getElementById('ebook-form').reset();
    renderEbookTable(ebooks);
  }
}

async function saveEbook(button) {
  const row = button.closest('.ebook-row');
  if (!row) return;

  const id = row.dataset.id;
  const index = Number(row.dataset.index);
  const title = row.querySelector('.ebook-title').value.trim();
  const description = row.querySelector('.ebook-description').value.trim();
  const price = row.querySelector('.ebook-price').value.trim();

  if (!title || !description || !price) return;

  const ebook = {
    title,
    description,
    price: Number(price).toFixed(2)
  };

  if (id) {
    try {
      await apiRequest(`/ebooks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(ebook)
      });
      await loadEbooks();
      return;
    } catch (error) {
      if (error.status === 401) {
        showLogin();
        return;
      }
      console.warn('Failed to update eBook in backend:', error);
    }
  }

  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  ebooks[index] = ebook;
  setStorage(STORAGE_KEYS.ebooks, ebooks);
  renderEbookTable(ebooks);
}

async function deleteEbook(button) {
  const row = button.closest('.ebook-row');
  if (!row) return;

  const id = row.dataset.id;
  const index = Number(row.dataset.index);

  if (id) {
    try {
      await apiRequest(`/ebooks/${id}`, { method: 'DELETE' });
      await loadEbooks();
      return;
    } catch (error) {
      if (error.status === 401) {
        showLogin();
        return;
      }
      console.warn('Failed to delete eBook from backend:', error);
    }
  }

  const ebooks = getStorage(STORAGE_KEYS.ebooks);
  ebooks.splice(index, 1);
  setStorage(STORAGE_KEYS.ebooks, ebooks);
  renderEbookTable(ebooks);
}

async function updateBookingStatus(bookingId, status) {
  try {
    await apiRequest(`/bookings/${bookingId}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    await loadBookings();
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return;
    }
    console.warn('Failed to update booking status:', error);
    const bookings = getStorage(STORAGE_KEYS.bookings);
    const index = bookings.findIndex((booking) => booking.id === bookingId);
    if (index >= 0) {
      bookings[index].status = status;
      setStorage(STORAGE_KEYS.bookings, bookings);
      renderBookings(bookings);
    }
  }
}

async function updatePurchaseStatus(purchaseId, status) {
  try {
    await apiRequest(`/purchases/${purchaseId}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    await loadPurchases();
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return;
    }
    console.warn('Failed to update purchase status:', error);
  }
}

async function deleteMessage(button) {
  const row = button.closest('.admin-item');
  if (!row) return;

  const id = row.dataset.id;
  if (id) {
    try {
      await apiRequest(`/messages/${id}`, { method: 'DELETE' });
      await loadMessages();
      return;
    } catch (error) {
      if (error.status === 401) {
        showLogin();
        return;
      }
      console.warn('Failed to delete message from backend:', error);
    }
  }

  const messages = getStorage(STORAGE_KEYS.messages);
  const index = Array.from(row.parentNode.children).indexOf(row);
  if (index >= 0) {
    messages.splice(index, 1);
    setStorage(STORAGE_KEYS.messages, messages);
    renderMessages(messages);
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById('admin-username').value.trim();
  const password = document.getElementById('admin-password').value.trim();

  if (!username || !password) {
    setLoginFeedback('Username and password are required.');
    return;
  }

  try {
    const response = await apiRequest('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    setAdminToken(response.token);
    setLoginFeedback('Login successful.', false);
    showAdminContent();
    await Promise.all([loadBookings(), loadMessages(), loadPurchases(), loadEbooks()]);
  } catch (error) {
    setLoginFeedback('Login failed. Check credentials.', true);
  }
}

function handleLogout() {
  clearAdminToken();
  setLoginFeedback('Logged out. Please log in again.', true);
  updateLoginState();
}

function initAdmin() {
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('logout-button').addEventListener('click', handleLogout);
  updateLoginState();
  if (getAdminToken()) {
    Promise.all([loadBookings(), loadMessages(), loadPurchases(), loadEbooks()]);
  }
}

window.addEventListener('DOMContentLoaded', initAdmin);
