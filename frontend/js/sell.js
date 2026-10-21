// sell.js - create a listing (reusing a product or creating a new one)
const $ = id => document.getElementById(id);
let meta = null;

const mode = () => document.querySelector('input[name="mode"]:checked').value;

document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', () => {
  $('existingBox').hidden = mode() !== 'existing';
  $('newBox').hidden = mode() !== 'new';
}));

// Subject checkboxes, narrowed by the chosen branch/semester.
function fillSubjects() {
  const branchId = $('pBranch').value, semId = $('pSemester').value;
  const branch = meta.branches.find(b => b.branch_id == branchId);
  const sem = meta.semesters.find(s => s.semester_id == semId);
  const list = meta.subjects.filter(s =>
    (!branch || s.branch_code === branch.branch_code) && (!sem || s.semester_no === sem.semester_no));
  $('pSubjects').innerHTML = list.map(s => `
    <label class="check"><input type="checkbox" value="${s.subject_id}"> ${esc(s.subject_code)} – ${esc(s.subject_name)}</label>`).join('')
    || '<span class="subtitle">No subjects for this branch/semester.</span>';
}

$('sellForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = {
    price: $('price').value,
    item_condition: $('condition').value,
    listing_type: $('type').value,
    description: $('description').value,
  };
  if (mode() === 'existing') {
    body.product_id = $('productId').value;
  } else {
    Object.assign(body, {
      product_name: $('pName').value.trim(),
      author_brand: $('pAuthor').value.trim(),
      edition: $('pEdition').value.trim(),
      category_id: $('pCategory').value,
      branch_id: $('pBranch').value || null,
      semester_id: $('pSemester').value || null,
      subject_ids: [...$('pSubjects').querySelectorAll('input:checked')].map(c => Number(c.value)),
    });
    if (!body.product_name) return showMsg($('sellMsg'), 'Please enter a product name');
  }

  try {
    const res = await api('POST', '/api/listings', body);
    location.href = `/listing.html?id=${res.listing_id}`;
  } catch (err) {
    showMsg($('sellMsg'), err.message);
  }
});

(async () => {
  const user = await initPage();
  if (!requireUser(user)) return;

  meta = await api('GET', '/api/meta');
  const products = await api('GET', '/api/meta/products');
  $('productId').innerHTML = products.map(p =>
    `<option value="${p.product_id}">${esc(p.product_name)}${p.author_brand ? ' – ' + esc(p.author_brand) : ''} (${esc(p.category_name)})</option>`).join('');
  $('pCategory').innerHTML = meta.categories.map(c => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('');
  $('pBranch').innerHTML = '<option value="">—</option>' + meta.branches.map(b => `<option value="${b.branch_id}">${esc(b.branch_code)}</option>`).join('');
  $('pSemester').innerHTML = '<option value="">—</option>' + meta.semesters.map(s => `<option value="${s.semester_id}">Semester ${s.semester_no}</option>`).join('');
  $('pBranch').addEventListener('change', fillSubjects);
  $('pSemester').addEventListener('change', fillSubjects);
  fillSubjects();
})();
