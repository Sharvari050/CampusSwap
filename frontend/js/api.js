// api.js - helpers shared by every page. Loaded BEFORE each page's own script.

// Send a request to our backend and return the JSON data.
// fetch() = the browser's built-in way to make HTTP requests.
async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, // JS object -> JSON text
  });
  const data = await res.json().catch(() => ({}));
  // res.ok is true for status 200-299. Otherwise throw the server's message.
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Escape text before putting it into HTML, so a listing titled
// "<script>..." is shown as text instead of being run (prevents XSS).
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

const money = n => '₹' + Number(n).toLocaleString('en-IN');
const date = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const stars = n => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
const tag = (text, cls = '') => `<span class="tag ${cls}">${esc(text)}</span>`;
const statusTag = s => tag(s, `status-${s}`);
const param = name => new URLSearchParams(location.search).get(name); // ?id=5 -> "5"

const ICONS = {
  'Textbook': '📘', 'Calculator': '🧮', 'Drawing Instruments': '📐',
  'Lab Equipment': '🔬', 'Stationery': '✏️', 'Notes': '📝',
};

// Each category gets its own colours: [banner background, text colour].
const CATEGORY_COLORS = {
  'Textbook': ['#e0e7ff', '#4338ca'], 'Calculator': ['#dcfce7', '#15803d'],
  'Drawing Instruments': ['#fef3c7', '#b45309'], 'Lab Equipment': ['#cffafe', '#0e7490'],
  'Stationery': ['#fce7f3', '#be185d'], 'Notes': ['#ede9fe', '#6d28d9'],
};
// Returns inline CSS variables, e.g. style="--tint:#e0e7ff;--ink:#4338ca"
const tint = category => {
  const [bg, ink] = CATEGORY_COLORS[category] || ['#eef0ff', '#4f46e5'];
  return `--tint:${bg};--ink:${ink}`;
};
const initials = name => String(name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
const avatar = (name, cls = '') => `<span class="avatar ${cls}" aria-hidden="true">${esc(initials(name))}</span>`;
const condBadge = c => `<span class="cond cond-${esc(String(c).replace(/\s/g, ''))}">${esc(c)}</span>`;

// HTML for one listing card (used on the browse page).
function listingCard(l) {
  const academic = [l.category_name, l.branch_code, l.semester_no && `Sem ${l.semester_no}`].filter(Boolean).join(' · ');
  const type = { Both: 'Sale / Swap', Exchange: 'Swap only' }[l.listing_type];
  return `
    <a class="card" href="/listing.html?id=${l.listing_id}" style="${tint(l.category_name)}">
      <div class="card-media">
        <span class="card-icon">${ICONS[l.category_name] || '📦'}</span>
        ${type ? `<span class="badge-type">⇄ ${type}</span>` : ''}
      </div>
      <div class="card-body">
        <div class="card-cat">${esc(academic)}</div>
        <div class="title">${esc(l.product_name)}</div>
        <div class="meta">${esc(l.author_brand || '')}${l.edition ? ` · ${esc(l.edition)} ed.` : ''}</div>
        <div class="card-foot">
          ${l.listing_type === 'Exchange' ? '<span class="price exchange">Exchange</span>' : `<span class="price">${money(l.price)}</span>`}
          ${condBadge(l.item_condition)}
        </div>
        <div class="seller-line">${avatar(l.seller_name)} ${esc(l.seller_name)}</div>
      </div>
    </a>`;
}

// Grey placeholder cards shown while data is loading.
const skeletonCards = (n = 6) => Array.from({ length: n }, () => `
  <div class="card skeleton"><div class="card-media"></div>
    <div class="card-body"><div class="bar" style="width:40%"></div><div class="bar" style="width:85%"></div>
    <div class="bar" style="width:60%"></div></div></div>`).join('');

// Small pop-up message at the bottom of the screen.
function toast(message, isError = false) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.textContent = message;
  el.className = 'show' + (isError ? ' error' : '');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => (el.className = ''), 3000);
}

// Show a message inside a <div class="msg"> on the page.
function showMsg(el, message, ok = false) {
  el.textContent = message;
  el.className = `msg show ${ok ? 'ok' : 'error'}`;
}

// Ask the server who is logged in, then draw the navigation bar.
// Every page calls this first: `const user = await initPage();`
async function initPage() {
  let user = null;
  try { user = (await api('GET', '/api/auth/me')).user; } catch { /* server down: treat as guest */ }

  const nav = document.getElementById('nav');
  if (user) {
    nav.innerHTML = `
      <a href="/">Browse</a>
      <a href="/sell.html">Sell</a>
      <a href="/dashboard.html">My Account</a>
      ${user.is_admin ? '<a href="/reports.html">Reports</a>' : ''}
      <span class="hello">${avatar(user.full_name)} ${esc(user.full_name.split(' ')[0])}</span>
      <button class="btn small secondary" id="logoutBtn">Log out</button>`;
    document.getElementById('logoutBtn').onclick = async () => {
      await api('POST', '/api/auth/logout');
      location.href = '/';
    };
  } else {
    nav.innerHTML = `
      <a href="/">Browse</a>
      <a class="btn small" href="/login.html">Log in / Register</a>`;
  }

  // Highlight the link for the page we're on.
  const here = location.pathname === '/' ? '/' : location.pathname;
  nav.querySelectorAll('a:not(.btn)').forEach(a => {
    if (a.getAttribute('href') === here || (here === '/index.html' && a.getAttribute('href') === '/')) a.classList.add('active');
  });

  // Same footer on every page.
  if (!document.querySelector('.site-footer')) {
    document.body.insertAdjacentHTML('beforeend', `
      <footer class="site-footer">
        <b>CampusSwap</b> · A student-to-student marketplace for books & study equipment · DBMS Mini Project
      </footer>`);
  }
  return user;
}

// Send guests to the login page, then bring them back afterwards.
function requireUser(user) {
  if (!user) location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
  return !!user;
}
