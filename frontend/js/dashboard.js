// dashboard.js - My Account: listings, purchases, sales, wishlist, exchanges
const $ = id => document.getElementById(id);
const box = () => $('tabContent');
const table = (head, rows) => rows.length
  ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : '<p class="empty">Nothing here yet.</p>';
const productLink = (id, name) => `<a href="/listing.html?id=${id}">${esc(name)}</a>`;

// Run an API action, show the result, and redraw the current tab.
async function act(promise, okMessage) {
  try { await promise; toast(okMessage); } catch (err) { toast(err.message, true); }
  showTab(current);
}

// One function per tab. Each fetches its data and draws a table.
const TABS = {
  async listings() {
    const rows = await api('GET', '/api/listings/mine');
    box().innerHTML = `<p><a class="btn small" href="/sell.html">+ New listing</a></p>` + table(
      ['Item', 'Price', 'Condition', 'Type', 'Status', 'Actions'],
      rows.map(l => `<tr>
        <td>${productLink(l.listing_id, l.product_name)}</td>
        <td><b>${money(l.price)}</b></td><td>${condBadge(l.item_condition)}</td><td>${esc(l.listing_type)}</td>
        <td>${statusTag(l.status)}</td>
        <td>${l.status === 'Sold' ? '' : `
          <button class="btn small secondary" data-price="${l.listing_id}" data-current="${l.price}">Change price</button>
          ${l.status === 'Available'
            ? `<button class="btn small danger" data-remove="${l.listing_id}">Remove</button>`
            : `<button class="btn small" data-relist="${l.listing_id}">Relist</button>`}`}
        </td></tr>`));

    box().querySelectorAll('[data-price]').forEach(b => b.onclick = () => {
      const price = prompt('New price (₹):', b.dataset.current);
      if (price !== null) act(api('PUT', `/api/listings/${b.dataset.price}`, { price }), 'Price updated');
    });
    box().querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
      if (confirm('Remove this listing? Buyers will no longer see it.')) act(api('DELETE', `/api/listings/${b.dataset.remove}`), 'Listing removed');
    });
    box().querySelectorAll('[data-relist]').forEach(b => b.onclick = () =>
      act(api('PUT', `/api/listings/${b.dataset.relist}`, { status: 'Available' }), 'Listing is live again'));
  },

  async purchases() {
    const rows = await api('GET', '/api/orders/mine');
    box().innerHTML = table(
      ['Order', 'Item', 'Seller', 'Amount', 'Payment', 'Status', 'Review'],
      rows.map(o => `<tr>
        <td>#${o.order_id}<br><span class="subtitle">${date(o.order_date)}</span></td>
        <td>${productLink(o.listing_id, o.product_name)}</td>
        <td>${esc(o.seller_name)}</td><td>${money(o.amount)}</td>
        <td>${esc(o.method || '')} ${o.payment_status ? statusTag(o.payment_status) : ''}</td>
        <td>${statusTag(o.status)}</td>
        <td>${o.my_rating ? `<span class="stars">${stars(o.my_rating)}</span>`
          : o.status === 'Completed' ? `
            <select data-rating="${o.order_id}" aria-label="Rating">
              <option value="5">★★★★★ 5</option><option value="4">★★★★ 4</option><option value="3">★★★ 3</option>
              <option value="2">★★ 2</option><option value="1">★ 1</option></select>
            <input data-comment="${o.order_id}" placeholder="Comment (optional)" maxlength="500" style="margin-top:4px">
            <button class="btn small" data-review="${o.order_id}" style="margin-top:4px">Submit review</button>
            <button class="btn small danger" data-cancel="${o.order_id}" style="margin-top:4px">Cancel order</button>`
          : ''}</td></tr>`));

    box().querySelectorAll('[data-review]').forEach(b => b.onclick = () => {
      const id = b.dataset.review;
      act(api('POST', '/api/reviews', {
        order_id: id,
        rating: box().querySelector(`[data-rating="${id}"]`).value,
        comment: box().querySelector(`[data-comment="${id}"]`).value,
      }), 'Thanks for your review!');
    });
    box().querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => {
      if (confirm('Cancel this order? The payment will be refunded and the item relisted.'))
        act(api('POST', `/api/orders/${b.dataset.cancel}/cancel`), 'Order cancelled and refunded');
    });
  },

  async sales() {
    const rows = await api('GET', '/api/orders/sales');
    const earned = rows.filter(o => o.status === 'Completed').reduce((sum, o) => sum + o.amount, 0);
    box().innerHTML = `<p><b>Total earned:</b> ${money(earned)}</p>` + table(
      ['Order', 'Item', 'Buyer', 'Amount', 'Payment', 'Status'],
      rows.map(o => `<tr>
        <td>#${o.order_id}<br><span class="subtitle">${date(o.order_date)}</span></td>
        <td>${esc(o.product_name)}</td><td>${esc(o.buyer_name)}</td><td>${money(o.amount)}</td>
        <td>${o.payment_status ? statusTag(o.payment_status) : ''}</td><td>${statusTag(o.status)}</td></tr>`));
  },

  async wishlist() {
    const rows = await api('GET', '/api/wishlist');
    box().innerHTML = table(
      ['Item', 'Seller', 'Price', 'Condition', 'Status', ''],
      rows.map(w => `<tr>
        <td>${productLink(w.listing_id, w.product_name)}</td><td>${esc(w.seller_name)}</td>
        <td>${money(w.price)}</td><td>${esc(w.item_condition)}</td><td>${statusTag(w.status)}</td>
        <td><button class="btn small secondary" data-unwish="${w.listing_id}">Remove</button></td></tr>`));
    box().querySelectorAll('[data-unwish]').forEach(b => b.onclick = () =>
      act(api('DELETE', `/api/wishlist/${b.dataset.unwish}`), 'Removed from wishlist'));
  },

  async exchanges() {
    const { sent, received } = await api('GET', '/api/exchanges');
    const row = (e, buttons) => `<tr>
      <td>${esc(e.offered_by)} offers <b>${esc(e.offered_product)}</b></td>
      <td>for ${esc(e.requested_from)}'s <b>${esc(e.requested_product)}</b></td>
      <td>${esc(e.message || '')}</td><td>${statusTag(e.status)}</td>
      <td>${e.status === 'Pending' ? buttons(e.request_id) : ''}</td></tr>`;
    box().innerHTML =
      '<h3>Received</h3>' + table(['Offer', 'Your item', 'Message', 'Status', ''], received.map(e => row(e, id => `
        <button class="btn small" data-ex="${id}" data-action="accept">Accept</button>
        <button class="btn small danger" data-ex="${id}" data-action="reject">Reject</button>`))) +
      '<h3 style="margin-top:24px">Sent</h3>' + table(['Your offer', 'Their item', 'Message', 'Status', ''], sent.map(e => row(e, id => `
        <button class="btn small secondary" data-ex="${id}" data-action="cancel">Cancel</button>`)));
    box().querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
      if (b.dataset.action === 'accept' && !confirm('Accept? Both items will be marked as exchanged.')) return;
      act(api('PUT', `/api/exchanges/${b.dataset.ex}`, { action: b.dataset.action }), `Request ${b.dataset.action}ed`);
    });
  },
};

let current = 'listings';
async function showTab(name) {
  current = TABS[name] ? name : 'listings';
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === current));
  history.replaceState(null, '', `?tab=${current}`); // remember tab on refresh
  try { await TABS[current](); }
  catch (err) { box().innerHTML = `<p class="empty">${esc(err.message)}</p>`; }
}

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));

(async () => {
  const user = await initPage();
  if (!requireUser(user)) return;
  $('welcome').innerHTML = `<span style="display:inline-flex;align-items:center;gap:12px">${avatar(user.full_name, 'lg')} Hi, ${esc(user.full_name)}</span>`;
  $('profile').textContent = `${user.branch_code} · Semester ${user.semester_no} · ${user.email}`;
  showTab(param('tab') || 'listings');
})();
