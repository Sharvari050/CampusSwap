// login.js - log in and register
const $ = id => document.getElementById(id);
// Only follow ?next= if it's a path on THIS site (blocks redirects to other sites).
const goNext = () => {
  const next = param('next');
  location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
};

// Switch between the two forms.
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
  $('loginForm').hidden = tab.dataset.tab !== 'loginForm';
  $('registerForm').hidden = tab.dataset.tab !== 'registerForm';
}));

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); // stop the browser's default full-page form submit
  try {
    await api('POST', '/api/auth/login', { email: $('loginEmail').value, password: $('loginPassword').value });
    goNext();
  } catch (err) {
    showMsg($('loginMsg'), err.message);
  }
});

$('registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await api('POST', '/api/auth/register', {
      full_name: $('regName').value,
      email: $('regEmail').value,
      phone: $('regPhone').value,
      branch_id: $('regBranch').value,
      semester_id: $('regSemester').value,
      password: $('regPassword').value,
    });
    goNext();
  } catch (err) {
    showMsg($('registerMsg'), err.message);
  }
});

(async () => {
  const user = await initPage();
  if (user) return goNext(); // already logged in
  const meta = await api('GET', '/api/meta');
  $('regBranch').innerHTML = meta.branches.map(b => `<option value="${b.branch_id}">${esc(b.branch_code)} – ${esc(b.branch_name)}</option>`).join('');
  $('regSemester').innerHTML = meta.semesters.map(s => `<option value="${s.semester_id}">Semester ${s.semester_no}</option>`).join('');
})();
