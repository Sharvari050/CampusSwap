// index.js - browse & search page
const $ = id => document.getElementById(id);
const FILTERS = ['branch', 'semester', 'subject', 'category', 'condition', 'maxPrice', 'sort'];
let allSubjects = [];

// Fill the dropdowns from /api/meta.
async function loadFilters() {
  const meta = await api('GET', '/api/meta');
  $('branch').innerHTML += meta.branches.map(b => `<option value="${esc(b.branch_code)}">${esc(b.branch_code)}</option>`).join('');
  $('semester').innerHTML += meta.semesters.map(s => `<option value="${s.semester_no}">Semester ${s.semester_no}</option>`).join('');
  $('category').innerHTML += meta.categories.map(c => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('');
  allSubjects = meta.subjects;
  fillSubjects();

  // Category chips in the hero: clicking one sets the Category filter.
  $('catChips').innerHTML = meta.categories.map(c =>
    `<button type="button" class="chip" data-cat="${c.category_id}">${ICONS[c.category_name] || '📦'} ${esc(c.category_name)}</button>`).join('');
  $('catChips').querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    $('category').value = $('category').value === chip.dataset.cat ? '' : chip.dataset.cat; // click again = clear
    search();
    document.querySelector('.browse').scrollIntoView({ behavior: 'smooth' });
  }));
  return meta;
}

// Live numbers under the search bar, computed from all available listings.
async function loadStats(meta) {
  const all = await api('GET', '/api/listings');
  const sellers = new Set(all.map(l => l.seller_id)).size;
  $('heroStats').innerHTML = `
    <div><b>${all.length}</b><span>items available</span></div>
    <div><b>${sellers}</b><span>student sellers</span></div>
    <div><b>${meta.branches.length}</b><span>branches</span></div>
    <div><b>${meta.subjects.length}</b><span>subjects</span></div>`;
}

// Keep the hero chips in sync with the Category dropdown.
function syncChips() {
  document.querySelectorAll('#catChips .chip').forEach(c => c.classList.toggle('active', c.dataset.cat === $('category').value));
}

// Only show subjects that match the chosen branch/semester.
function fillSubjects() {
  const branch = $('branch').value, sem = $('semester').value;
  const keep = $('subject').value;
  const list = allSubjects.filter(s => (!branch || s.branch_code === branch) && (!sem || s.semester_no == sem));
  $('subject').innerHTML = '<option value="">All subjects</option>' +
    list.map(s => `<option value="${s.subject_id}">${esc(s.subject_code)} – ${esc(s.subject_name)}</option>`).join('');
  if (list.some(s => s.subject_id == keep)) $('subject').value = keep;
}

// Build ?q=...&branch=... from the form, call the API, draw the cards.
async function search() {
  const params = new URLSearchParams();
  const q = $('q').value.trim();
  if (q) params.set('q', q);
  for (const f of FILTERS) if ($(f).value) params.set(f, $(f).value);
  syncChips();
  $('results').innerHTML = skeletonCards();

  try {
    const listings = await api('GET', '/api/listings?' + params);
    $('resultCount').textContent = `${listings.length} item${listings.length === 1 ? '' : 's'} available`;
    $('results').innerHTML = listings.length
      ? listings.map(listingCard).join('')
      : '<p class="empty">No items match these filters. Try removing one.</p>';
  } catch (err) {
    $('resultCount').textContent = '';
    $('results').innerHTML = `<p class="empty">Could not load listings: ${esc(err.message)}</p>`;
  }
}

$('searchForm').addEventListener('submit', e => { e.preventDefault(); search(); });
for (const f of FILTERS) $(f).addEventListener('change', () => {
  if (f === 'branch' || f === 'semester') fillSubjects();
  search();
});
$('resetBtn').addEventListener('click', () => {
  $('q').value = '';
  for (const f of FILTERS) $(f).value = f === 'sort' ? 'newest' : '';
  fillSubjects();
  search();
});

// Show up to 6 recommended items for the logged-in student.
async function loadRecommendations() {
  try {
    const recs = await api('GET', '/api/listings/recommended');
    if (!recs.length) return;
    $('recommendations').innerHTML = recs.map(listingCard).join('');
    $('recommendBox').hidden = false;
  } catch { /* recommendations are optional - ignore errors */ }
}

(async () => {
  const user = await initPage();
  const meta = await loadFilters();
  search();
  loadStats(meta);
  if (user) loadRecommendations();
})();
