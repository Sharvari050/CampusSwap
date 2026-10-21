// reports.js - admin reports page
const $ = id => document.getElementById(id);

// Draw one report section: heading, where the data comes from, and a table.
function section(title, source, head, rows) {
  return `
    <div class="panel">
      <h3 style="margin-bottom:0">${title}</h3>
      <div class="source">${source}</div>
      ${rows.length ? `<div class="table-wrap"><table>
        <thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody></table></div>`
      : '<p class="empty">No data yet.</p>'}
    </div>`;
}
const tr = cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;

(async () => {
  const user = await initPage();
  if (!requireUser(user)) return;

  let r;
  try { r = await api('GET', '/api/reports'); }
  catch (err) { $('content').innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }

  const s = r.summary;
  $('content').innerHTML = `
    <div class="stats">
      <div class="stat"><div class="num">${s.students}</div><div class="lbl">Registered students</div></div>
      <div class="stat"><div class="num">${s.available_listings}</div><div class="lbl">Available listings</div></div>
      <div class="stat"><div class="num">${s.completed_orders}</div><div class="lbl">Completed orders</div></div>
      <div class="stat"><div class="num">${money(s.total_sales)}</div><div class="lbl">Total sales value</div></div>
    </div>

    <div class="two">
      ${section('Orders by status', 'vw_order_report · GROUP BY order_status',
        ['Status', 'Orders', 'Total value'],
        r.orderStatus.map(o => tr([statusTag(o.order_status), o.orders, money(o.total_value)])))}
      ${section('Seller ratings', 'vw_seller_ratings · AVG(rating)',
        ['Seller', 'Reviews', 'Average'],
        r.sellers.map(x => tr([esc(x.seller_name), x.total_reviews, `<span class="stars">${stars(x.avg_rating)}</span> ${x.avg_rating}`])))}
    </div>

    ${section('Category statistics', 'vw_category_stats · COUNT / SUM(CASE) / AVG',
      ['Category', 'Total listed', 'Available', 'Sold', 'Avg price'],
      r.categories.map(c => tr([esc(c.category_name), c.total_listings, c.available, c.sold, c.avg_price ? money(c.avg_price) : '—'])))}

    <div class="two">
      ${section('Students with multiple purchases', 'GROUP BY buyer · HAVING COUNT(*) > 1',
        ['Student', 'Purchases', 'Total spent'],
        r.topBuyers.map(b => tr([esc(b.full_name), b.purchases, money(b.total_spent)])))}
      ${section('Listing status audit log', 'listing_audit · filled by trigger trg_listing_status_audit',
        ['Item', 'Change', 'When'],
        r.audit.map(a => tr([esc(a.product_name), `${statusTag(a.old_status)} → ${statusTag(a.new_status)}`, new Date(a.changed_at).toLocaleString('en-IN')])))}
    </div>

    ${section('Listings per subject', 'vw_subject_listing_count · LEFT JOIN through product_subject',
      ['Subject', 'Branch', 'Semester', 'Listings'],
      r.subjects.map(x => tr([`${esc(x.subject_code)} – ${esc(x.subject_name)}`, esc(x.branch_code), x.semester_no, x.listings])))}

    ${section('All orders', 'vw_order_report',
      ['#', 'Date', 'Item', 'Buyer', 'Seller', 'Amount', 'Payment', 'Status'],
      r.orders.map(o => tr([o.order_id, date(o.order_date), esc(o.product_name), esc(o.buyer_name), esc(o.seller_name),
        money(o.amount), `${esc(o.payment_method || '')} ${o.payment_status ? statusTag(o.payment_status) : ''}`, statusTag(o.order_status)])))}
  `;
})();
