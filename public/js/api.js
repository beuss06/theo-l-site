// public/js/api.js
// Petites fonctions utilitaires pour parler à l'API + helpers UI
// 🔒 Les cookies de session sont envoyés automatiquement par le navigateur.

async function apiGet(url) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }});
  if (!r.ok) throw new Error('Requête échouée: ' + url);
  return r.json();
}

async function apiPost(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  if (!r.ok) throw new Error('POST échoué: ' + url);
  return r.json();
}

async function apiPatch(url, body) {
  const r = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  if (!r.ok) throw new Error('PATCH échoué: ' + url);
  return r.json();
}

function byId(id){ return document.getElementById(id); }

function setText(id, txt){ const el = byId(id); if (el) el.textContent = txt; }

function renderTable(containerId, rows, columns) {
  const container = byId(containerId);
  if (!container) return;
  container.innerHTML = '';
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const trh = document.createElement('tr');
  columns.forEach(c => {
    const th = document.createElement('th');
    th.textContent = c.label;
    trh.appendChild(th);
  });
  thead.appendChild(trh);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  rows.forEach(row => {
    const tr = document.createElement('tr');
    columns.forEach(c => {
      const td = document.createElement('td');
      td.textContent = typeof c.render === 'function' ? c.render(row) : (row[c.key] ?? '');
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

async function logoutThenGoHome() {
  try { await apiPost('/api/logout'); } catch {}
  location.href = '/';
}

export { apiGet, apiPost, apiPatch, byId, setText, renderTable, logoutThenGoHome };
