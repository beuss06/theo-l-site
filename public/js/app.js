// ===============================
// Onglets et navigation
// ===============================
const tabs = {
  home: document.getElementById('tab-home'),
  jeux: document.getElementById('tab-jeux'),
  devoirs: document.getElementById('tab-devoirs')
};

// Quand on clique sur un bouton d’onglet → on affiche l’onglet correspondant
document.querySelectorAll('.tab-btn, [data-open]').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab || btn.dataset.open;
    Object.values(tabs).forEach(el => el.classList.remove('active'));
    tabs[tab].classList.add('active');
    closeParentOverlay(); // à chaque changement d’onglet → fermer le Mode Parent
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

// ===============================
// Session utilisateur (login)
// ===============================
let CURRENT_USER = null;

(async () => {
  try {
    const res = await fetch('/api/me');
    const j = await res.json();
    if (j.ok) {
      CURRENT_USER = j.user;
      document.getElementById('user-name').textContent = CURRENT_USER.name;
      await fetchAndRenderDifficulty();
      renderStars();
    } else {
      location.href = '/';
    }
  } catch {
    location.href = '/';
  }
})();

// Bouton déconnexion
document.getElementById('logout-btn')?.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  location.href = '/';
});

// ===============================
// Système d’étoiles locales
// ===============================
function starsKeyForToday() {
  return 'theo-stars-' + new Date().toISOString().slice(0, 10);
}

function getStars() {
  const k = starsKeyForToday();
  return { key: k, count: Number(localStorage.getItem(k) || 0) };
}

export function addStar(n = 1) {
  const { key, count } = getStars();
  const next = Math.min(3, count + n);
  localStorage.setItem(key, String(next));
  renderStars();
}

function renderStars() {
  const { count } = getStars();
  const s = '★ '.repeat(count) + '☆ '.repeat(3 - count);
  const el = document.getElementById('xp-stars');
  if (el) el.textContent = s.trim();
}

// ===============================
// Réglages de difficulté (API)
// ===============================
let CURRENT_DIFFICULTY = 20;

async function fetchAndRenderDifficulty() {
  const r = await fetch('/api/settings');
  const j = await r.json();
  CURRENT_DIFFICULTY = j?.settings?.difficulty || 20;
  const sel = document.getElementById('difficulty');
  if (sel) sel.value = String(CURRENT_DIFFICULTY);
}

// ===============================
// Mode Parent (overlay) — robuste
// ===============================
const overlay       = document.getElementById('parent-overlay');
const gearBtn       = document.getElementById('parent-gear');
const closeBtn      = document.getElementById('parent-close');
const saveBtn       = document.getElementById('parent-save');
const cancelBtn     = document.getElementById('parent-cancel');
const statusEl      = document.getElementById('parent-status');
const difficultySel = document.getElementById('difficulty');
const panel         = document.querySelector('#parent-overlay .panel');

// Fermé par défaut
overlay.hidden = true;

// Helper pour fermer le panneau de manière “sûre”
function closeParentOverlay() {
  overlay.hidden = true;          // méthode standard
  overlay.style.display = 'none'; // ceinture et bretelles
  setTimeout(() => { overlay.style.display = ''; }, 0);
}

// Helper pour ouvrir le panneau
function openParentOverlay() {
  return fetchAndRenderDifficulty().then(() => {
    statusEl.textContent = '';
    overlay.hidden = false;
    overlay.style.display = '';
  });
}

// Empêche les clics DANS le panneau de se propager à l’overlay
panel?.addEventListener('click', (e) => e.stopPropagation());

// Ouvrir en cliquant sur la roue crantée
gearBtn?.addEventListener('click', async () => {
  if (!CURRENT_USER) return;
  if (['SUPERADMIN', 'ADMIN'].includes(CURRENT_USER.role)) {
    await openParentOverlay();
    await renderScores();
  } else {
    alert('Accès réservé aux parents.');
  }
});

// Enregistrer les réglages
saveBtn?.addEventListener('click', async () => {
  const d = Number(difficultySel.value);
  const body = new URLSearchParams({ difficulty: String(d) });

  const oldText = saveBtn.textContent;
  saveBtn.disabled = true;
  saveBtn.textContent = 'Enregistrement...';

  const r = await fetch('/api/settings', { method: 'PATCH', body });

  saveBtn.disabled = false;
  saveBtn.textContent = oldText;

  if (r.ok) {
    statusEl.textContent = '✅ Réglages enregistrés.';
    setTimeout(() => { closeParentOverlay(); }, 300);
  } else {
    statusEl.textContent = '❌ Erreur lors de l’enregistrement.';
  }
});

// Annuler = fermer + restaurer la valeur depuis la DB
cancelBtn?.addEventListener('click', async () => {
  await fetchAndRenderDifficulty();
  closeParentOverlay();
});

// X de fermeture
closeBtn?.addEventListener('click', closeParentOverlay);

// Clic sur le fond sombre
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closeParentOverlay();
});

// Touche Échap
document.addEventListener('keydown', (e) => {
  if (!overlay.hidden && e.key === 'Escape') closeParentOverlay();
});

// ===============================
// Jeux
// ===============================
import { startMathRapid } from './games/math-rapid.js';
import { startMemory } from './games/memory.js';
import { startFrenchWords } from './games/french-words.js';

// Lancer un jeu
document.querySelectorAll('.play-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const root = document.getElementById('game-root');
    root.hidden = false;
    root.innerHTML = '';
    const game = btn.dataset.game;
    if (game === 'math-rapid') startMathRapid(root, CURRENT_DIFFICULTY);
    if (game === 'memory') startMemory(root);
    if (game === 'french-words') startFrenchWords(root);

    Object.values(tabs).forEach(el => el.classList.remove('active'));
    tabs.jeux.classList.add('active');
  });
});

// ===============================
// Exercices rapides (10 calculs)
// ===============================
document.getElementById('start-exo')?.addEventListener('click', () => {
  const root = document.getElementById('exo-root');
  root.hidden = false;
  root.innerHTML = '';

  let score = 0, total = 10, asked = 0, a = 0, b = 0, op = '+';
  const max = CURRENT_DIFFICULTY;

  const p = document.createElement('p');
  const input = document.createElement('input');
  input.type = 'number';
  input.inputMode = 'numeric';

  const btn = document.createElement('button');
  btn.className = 'btn primary';
  btn.textContent = 'Valider';

  function next() {
    a = Math.floor(Math.random() * (max + 1));
    b = Math.floor(Math.random() * (max + 1));
    op = Math.random() < .5 ? '+' : '-';
    if (op === '-' && b > a) [a, b] = [b, a];
    p.textContent = `Question ${asked + 1}/${total} : ${a} ${op} ${b} = ?`;
    input.value = '';
    input.focus();
  }

  function expect() { return op === '+' ? (a + b) : (a - b); }

  btn.addEventListener('click', async () => {
    const val = Number(input.value);
    if (val === expect()) score++;
    asked++;
    if (asked < total) next();
    else {
      root.innerHTML = `<p>Résultat : ${score}/${total}</p>`;
      if (score >= 8) {
        root.innerHTML += `<p>Bravo ! Tu gagnes ⭐</p>`;
        addStar?.();
      } else {
        root.innerHTML += `<p>Encore un petit effort et tu auras une étoile !</p>`;
      }
      await recordScore('exo-10', { score });
      await renderScores();
    }
  });

  root.append(p, input, btn);
  next();
});

// ===============================
// Scores
// ===============================
export async function recordScore(game, payload) {
  await fetch('/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ game, payload })
  });
}

async function fetchScores(limit = 20) {
  const r = await fetch('/api/scores');
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j.scores) ? j.scores.slice(0, limit) : [];
}

async function renderScores() {
  const root = document.getElementById('scores-view');
  if (!root) return;
  const rows = await fetchScores(20);
  root.innerHTML = rows.map(s => {
    const t = s.createdAt?.slice(0, 19).replace('T', ' ') || '';
    const info = typeof s.payload === 'string' ? s.payload : JSON.stringify(s.payload);
    return `• [${t}] ${s.game} — ${info}`;
  }).join('<br>') || '—';
}
