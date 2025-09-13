const form = document.getElementById('login-form');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = new URLSearchParams(fd);
    const res = await fetch('/api/login', { method:'POST', body });
    const data = await res.json().catch(()=>({}));
    const err = document.getElementById('login-error');
    if (data?.ok) { location.href = '/app.html'; } else { err.hidden = false; }
  });
}
