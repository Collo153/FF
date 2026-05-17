const STORAGE_KEYS = {
  ebooks: 'ff_ebooks',
  bookings: 'ff_bookings',
  messages: 'ff_messages'
};

let ebookData = [];
const API_BASE = '/api';

async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json'
    },
    ...options
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || response.statusText);
  }

  return response.json();
}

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

function renderEbooks(ebooks) {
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
          <button class="btn btn-secondary" onclick="purchaseEbook('${escapeJsString(ebook.id || '')}')">Buy Now</button>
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
  return String(value).replace(/'/g, "\\'").replace(/\"/g, '\\"');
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

function getEbookById(id) {
  return ebookData.find((ebook) => ebook.id === id);
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function loadEbooks() {
  try {
    const ebooks = await apiRequest('/ebooks');
    ebookData = ebooks;
    renderEbooks(ebooks);
  } catch (error) {
    console.warn('Unable to load eBooks from backend:', error);
    const ebooks = getEbooks();
    ebookData = ebooks;
    renderEbooks(ebooks);
  }
}

async function submitBooking(event) {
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
    status: 'New'
  };

  try {
    await apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(booking)
    });
    feedback.textContent = `Thank you ${name}! Your booking request has been sent.`;
  } catch (error) {
    console.warn('Booking API failed, saving locally:', error);
    saveBooking(booking);
    feedback.textContent = 'Your booking was saved locally because the backend is unavailable.';
  }

  event.target.reset();
  return false;
}

async function purchaseEbook(ebookId) {
  const ebook = getEbookById(ebookId);
  if (!ebook) {
    alert('Unable to find that eBook. Please refresh the page and try again.');
    return;
  }

  const buyerName = prompt('Enter your name for this purchase:');
  if (!buyerName || !buyerName.trim()) {
    alert('Name is required to complete the purchase request.');
    return;
  }

  const buyerEmail = prompt('Enter your email for confirmation:');
  if (!buyerEmail || !buyerEmail.trim() || !validateEmail(buyerEmail.trim())) {
    alert('A valid email is required to complete the purchase request.');
    return;
  }

  try {
    await apiRequest('/purchases', {
      method: 'POST',
      body: JSON.stringify({
        ebookId,
        buyerName: buyerName.trim(),
        buyerEmail: buyerEmail.trim()
      })
    });

    alert(`Thanks! Your purchase request for "${ebook.title}" has been sent. You will receive a confirmation email soon.`);
  } catch (error) {
    console.error('Purchase request failed:', error);
    alert('Unable to complete the purchase request right now. Please try again later.');
  }
}

async function submitContact(event) {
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

  try {
    await apiRequest('/messages', {
      method: 'POST',
      body: JSON.stringify(message)
    });
    feedback.textContent = 'Message sent! Thank you — you will hear back soon.';
  } catch (error) {
    console.warn('Contact API failed, saving locally:', error);
    saveMessage(message);
    feedback.textContent = 'Your message was saved locally because the backend is unavailable.';
  }

  event.target.reset();
  return false;
}

window.addEventListener('DOMContentLoaded', loadEbooks);
