// listing.js - one listing: details, buy, wishlist, exchange, seller reviews
const $ = id => document.getElementById(id);
const listingId = param('id');
let user = null;
let listing = null;

function render(reviews, myExchangeable) {
  const l = listing;
  const isMine = user && user.student_id === l.seller_id;
  const available = l.status === 'Available';
  const r = l.seller_rating;
  const subjects = l.subjects.map(s => tag(`${s.subject_code} ${s.subject_name}`)).join(' ');

  // ----- right-hand action box -----
  let actions = '';
  if (!available) {
    actions = `<p>This item is <b>${esc(l.status.toLowerCase())}</b>.</p>`;
  } else if (!user) {
    actions = `<a class="btn full" href="/login.html?next=${encodeURIComponent(location.pathname + location.search)}">Log in to buy or exchange</a>`;
  } else if (isMine) {
    actions = `<p>This is your listing. Manage it from <a href="/dashboard.html">My Account</a>.</p>`;
  } else {
    if (l.listing_type !== 'Exchange') {
      actions += `
        <h3>Buy now</h3>
        <label for="method">Payment method (simulated)</label>
        <select id="method"><option>UPI</option><option>Card</option><option>Cash</option></select>
        <label class="check"><input type="checkbox" id="simFail"> Demo: simulate payment failure (ROLLBACK)</label>
        <button class="btn full" id="buyBtn">Buy for ${money(l.price)}</button>`;
    }
    if (l.listing_type !== 'Sale') {
      actions += `
        <h3 style="margin-top:20px">Offer an exchange</h3>
        ${myExchangeable.length ? `
          <label for="offer">Your item to offer</label>
          <select id="offer">${myExchangeable.map(m => `<option value="${m.listing_id}">${esc(m.product_name)}</option>`).join('')}</select>
          <label for="exMsg">Message (optional)</label>
          <input id="exMsg" maxlength="300">
          <button class="btn secondary full" id="exchangeBtn">Send exchange request</button>`
        : `<p class="subtitle">You need an available listing marked "Exchange" or "Both" to offer. <a href="/sell.html">List one</a>.</p>`}`;
    }
    actions += `<button class="btn secondary full" id="wishBtn">♡ Add to wishlist</button>`;
  }
  actions += '<div class="msg" id="actionMsg"></div>';

  $('content').innerHTML = `
    <div class="detail">
      <div>
        <div class="panel" style="${tint(l.category_name)}">
          <div class="detail-media">${ICONS[l.category_name] || '📦'}</div>
          <h1 class="page-title">${esc(l.product_name)}</h1>
          <p class="subtitle">${esc(l.author_brand || '')}${l.edition ? ` · ${esc(l.edition)} edition` : ''}</p>
          <div class="tags">
            ${statusTag(l.status)} ${tag(l.category_name)} ${tag(l.item_condition)}
            ${l.branch_code ? tag(l.branch_code) : ''} ${l.semester_no ? tag('Semester ' + l.semester_no) : ''}
            ${tag(l.listing_type === 'Both' ? 'Sale / Exchange' : l.listing_type)}
          </div>
          ${subjects ? `<p><b>Subjects:</b></p><div class="tags">${subjects}</div>` : ''}
          ${l.description ? `<p><b>Seller's notes:</b> ${esc(l.description)}</p>` : ''}
          <p class="subtitle">Listed on ${date(l.created_at)}</p>
        </div>

        <div class="panel">
          <h2>About the seller</h2>
          <div class="seller-card">
            ${avatar(l.seller_name, 'lg')}
            <div>
              <b>${esc(l.seller_name)}</b><br>
              ${r.review_count ? `<span class="stars">${stars(r.avg_rating)}</span> ${r.avg_rating} · ${r.review_count} review${r.review_count > 1 ? 's' : ''}` : '<span class="subtitle">No reviews yet</span>'}
            </div>
          </div>
          ${user ? `<p>✉️ ${esc(l.seller_contact.email)}${l.seller_contact.phone ? ' &nbsp;·&nbsp; 📞 ' + esc(l.seller_contact.phone) : ''}</p>` : '<p class="subtitle">Log in to see contact details.</p>'}
          ${reviews.map(rv => `
            <div class="review">
              <div style="display:flex;align-items:center;gap:8px">${avatar(rv.reviewer)} <b>${esc(rv.reviewer)}</b> <span class="stars">${stars(rv.rating)}</span></div>
              ${rv.comment ? `<div style="margin-top:4px">“${esc(rv.comment)}”</div>` : ''}
              <div class="subtitle" style="margin:2px 0 0;font-size:.82rem">Bought ${esc(rv.product_name)} · ${date(rv.created_at)}</div>
            </div>`).join('')}
        </div>
      </div>

      <aside class="panel" style="align-self:start">
        <div class="price-note">${l.listing_type === 'Exchange' ? 'Available for' : 'Price'}</div>
        <div class="big-price">${l.listing_type === 'Exchange' ? 'Exchange only' : money(l.price)}</div>
        <div style="margin:8px 0 4px">${condBadge(l.item_condition)}</div>
        ${actions}
      </aside>
    </div>`;

  wireButtons();
}

function wireButtons() {
  const msg = $('actionMsg');

  $('buyBtn')?.addEventListener('click', async () => {
    if (!confirm(`Buy "${listing.product_name}" for ${money(listing.price)}?`)) return;
    try {
      const res = await api('POST', '/api/orders', {
        listing_id: listing.listing_id,
        method: $('method').value,
        simulate_failure: $('simFail').checked,
      });
      showMsg(msg, `Purchase complete! Order #${res.order_id}. Redirecting to your purchases…`, true);
      setTimeout(() => (location.href = '/dashboard.html?tab=purchases'), 1500);
    } catch (err) {
      showMsg(msg, err.message);
      load(); // re-read from DB: after a ROLLBACK the item is still Available
    }
  });

  $('wishBtn')?.addEventListener('click', async () => {
    try {
      await api('POST', '/api/wishlist', { listing_id: listing.listing_id });
      toast('Saved to your wishlist ♥');
    } catch (err) { toast(err.message, true); }
  });

  $('exchangeBtn')?.addEventListener('click', async () => {
    try {
      await api('POST', '/api/exchanges', {
        offered_listing_id: $('offer').value,
        requested_listing_id: listing.listing_id,
        message: $('exMsg').value,
      });
      showMsg(msg, 'Exchange request sent! Track it in My Account → Exchanges.', true);
    } catch (err) { showMsg(msg, err.message); }
  });
}

async function load() {
  try {
    listing = await api('GET', `/api/listings/${encodeURIComponent(listingId)}`);
  } catch (err) {
    $('content').innerHTML = `<p class="empty">${esc(err.message)}</p>`;
    return;
  }
  document.title = `${listing.product_name} - CampusSwap`;
  const reviews = await api('GET', `/api/reviews/seller/${listing.seller_id}`);
  // My listings that I could offer in an exchange.
  let myExchangeable = [];
  if (user && user.student_id !== listing.seller_id && listing.listing_type !== 'Sale') {
    const mine = await api('GET', '/api/listings/mine');
    myExchangeable = mine.filter(m => m.status === 'Available' && m.listing_type !== 'Sale');
  }
  render(reviews, myExchangeable);
}

(async () => {
  user = await initPage();
  load();
})();
