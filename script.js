/* ============================================================
   MediRecord — script.js
   Gestion des patients avec localStorage
   ============================================================ */

// ─── État global ─────────────────────────────────────────────
let patients = [];
let deleteTargetId = null;
let toastTimer = null;

// ─── Initialisation ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadPatients();
  setCurrentDate();
  setupNav();
  navigateTo('dashboard');
});

function loadPatients() {
  try {
    patients = JSON.parse(localStorage.getItem('medirecord_patients')) || [];
  } catch {
    patients = [];
  }
}

function savePatients() {
  localStorage.setItem('medirecord_patients', JSON.stringify(patients));
}

// ─── Date du jour ─────────────────────────────────────────────
function setCurrentDate() {
  const el = document.getElementById('current-date');
  const now = new Date();
  const opts = { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' };
  el.textContent = now.toLocaleDateString('fr-FR', opts);
}

// ─── Navigation ───────────────────────────────────────────────
function setupNav() {
  document.querySelectorAll('.nav-item').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(link.dataset.view);
    });
  });
}

const PAGE_META = {
  dashboard: { title: 'Tableau de bord', sub: 'Vue d\'ensemble du système' },
  add:       { title: 'Nouveau patient', sub: 'Enregistrement d\'un patient' },
  list:      { title: 'Liste des patients', sub: 'Tous les patients enregistrés' },
};

function navigateTo(view) {
  // Mise à jour nav
  document.querySelectorAll('.nav-item').forEach(l => l.classList.toggle('active', l.dataset.view === view));
  // Mise à jour vues
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  // Mise à jour titre
  const meta = PAGE_META[view] || {};
  document.getElementById('page-title').textContent = meta.title || '';
  document.getElementById('page-sub').textContent   = meta.sub || '';

  if (view === 'dashboard') renderDashboard();
  if (view === 'list')      renderList();
}

// ─── Génération NHC ───────────────────────────────────────────
function generateNHC() {
  const year = new Date().getFullYear();
  const lastNHC = patients
    .filter(p => p.nhc.startsWith(String(year)))
    .map(p => parseInt(p.nhc.slice(4), 10))
    .reduce((max, n) => Math.max(max, n), 0);
  const seq = String(lastNHC + 1).padStart(4, '0');
  return `${year}${seq}`;
}

// ─── Calcul de l'âge ──────────────────────────────────────────
function calcAge(dob) {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age < 0 ? 0 : age;
}

// ─── Formatage date ───────────────────────────────────────────
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

// ─── Ajout d'un patient ───────────────────────────────────────
function addPatient() {
  const nom    = document.getElementById('nom').value.trim().toUpperCase();
  const prenom = document.getElementById('prenom').value.trim();
  const dob    = document.getElementById('dob').value;

  let valid = true;
  clearErrors();

  if (!nom) { showError('err-nom', 'Le nom est obligatoire'); markError('nom'); valid = false; }
  if (!prenom) { showError('err-prenom', 'Le prénom est obligatoire'); markError('prenom'); valid = false; }
  if (!dob) { showError('err-dob', 'La date de naissance est obligatoire'); markError('dob'); valid = false; }
  else if (new Date(dob) > new Date()) { showError('err-dob', 'La date ne peut pas être dans le futur'); markError('dob'); valid = false; }

  if (!valid) return;

  const nhc = generateNHC();
  const patient = {
    id:        Date.now(),
    nhc,
    nom,
    prenom,
    dob,
    createdAt: new Date().toISOString(),
  };

  patients.unshift(patient);
  savePatients();
  clearForm();

  // Montrer le NHC généré brièvement
  showToast(`Patient enregistré — NHC : ${nhc}`);
  navigateTo('list');
}

function clearErrors() {
  ['nom', 'prenom', 'dob'].forEach(f => {
    document.getElementById(`err-${f}`).textContent = '';
    document.getElementById(f).classList.remove('error');
  });
}
function showError(id, msg) { document.getElementById(id).textContent = msg; }
function markError(id) { document.getElementById(id).classList.add('error'); }

function clearForm() {
  document.getElementById('nom').value = '';
  document.getElementById('prenom').value = '';
  document.getElementById('dob').value = '';
  clearErrors();
  document.getElementById('nhc-preview').textContent = '— sera généré à l\'enregistrement';
}

// ─── Tableau de bord ──────────────────────────────────────────
function renderDashboard() {
  const total = patients.length;
  const now   = new Date();
  const month = patients.filter(p => {
    const d = new Date(p.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  document.getElementById('stat-total').textContent    = total;
  document.getElementById('stat-month').textContent    = month;
  document.getElementById('stat-last-nhc').textContent = patients[0]?.nhc || '—';

  const tbody = document.getElementById('recent-body');
  const recent = patients.slice(0, 5);

  if (recent.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="5">Aucun patient enregistré</td></tr>';
    return;
  }

  tbody.innerHTML = recent.map(p => `
    <tr>
      <td><span class="nhc-tag">${p.nhc}</span></td>
      <td><strong>${p.nom}</strong></td>
      <td>${p.prenom}</td>
      <td>${fmtDate(p.dob)}</td>
      <td>${calcAge(p.dob)} ans</td>
    </tr>
  `).join('');
}

// ─── Liste patients ───────────────────────────────────────────
function renderList(query = '') {
  const q = query.toLowerCase().trim();
  const filtered = q
    ? patients.filter(p =>
        p.nom.toLowerCase().includes(q) ||
        p.prenom.toLowerCase().includes(q) ||
        p.nhc.includes(q)
      )
    : [...patients];

  document.getElementById('list-count').textContent = `${filtered.length} patient(s)`;

  const tbody = document.getElementById('patients-body');

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">Aucun patient trouvé</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(p => `
    <tr>
      <td><span class="nhc-tag">${p.nhc}</span></td>
      <td><strong>${p.nom}</strong></td>
      <td>${p.prenom}</td>
      <td>${fmtDate(p.dob)}</td>
      <td>${calcAge(p.dob)} ans</td>
      <td>
        <button class="btn-icon" onclick="openDeleteModal(${p.id}, '${p.nom} ${p.prenom}')">
          🗑 Supprimer
        </button>
      </td>
    </tr>
  `).join('');
}

function filterPatients() {
  const q = document.getElementById('search-input').value;
  renderList(q);
}

// ─── Suppression ──────────────────────────────────────────────
function openDeleteModal(id, name) {
  deleteTargetId = id;
  document.getElementById('modal-patient-name').textContent = `Supprimer ${name} ? Cette action est irréversible.`;
  document.getElementById('modal-overlay').classList.add('show');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.remove('show');
  deleteTargetId = null;
}
function confirmDelete() {
  if (!deleteTargetId) return;
  patients = patients.filter(p => p.id !== deleteTargetId);
  savePatients();
  closeModal();
  renderList(document.getElementById('search-input').value);
  showToast('Patient supprimé', 'error');
}
// Fermer modal en cliquant hors
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target.id === 'modal-overlay') closeModal();
});

// ─── Toast ────────────────────────────────────────────────────
function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
}
