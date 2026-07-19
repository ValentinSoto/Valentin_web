/* ══════════════════════════════════════════════════════
   MiCurso v2 — Interacciones completas
   - Navegación lateral con vistas
   - Acordeón de unidades (chevron)
   - Modal de semana: Cerrar / Marcar / Agregar documento
   - Modal de documento: nombre, tipo, URL → localStorage
   - Borrar documentos con confirmación
   - Progreso general dinámico
══════════════════════════════════════════════════════ */

const TOTAL_WEEKS  = 16;
const STORAGE_KEY  = 'micurso_week_documents';

// ── Persistencia ───────────────────────────────────────
let weekDocuments = loadDocuments();

function loadDocuments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveDocuments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(weekDocuments));
  } catch {
    console.warn('localStorage no disponible; los documentos no persistirán.');
  }
}

// ── Estado del modal de semana ─────────────────────────
let activeWeekBox    = null;
let activeWeekNumber = null;

// ── Estado del modal de documento ─────────────────────
let activeDocWeek = null;

// ══════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initSidebarNav();
  initAccordions();
  initWeekBoxes();
  initWeekModal();
  initDocModal();
  initLogout();
  updateProgress();
});

// ══════════════════════════════════════════════════════
// NAVEGACIÓN LATERAL
// ══════════════════════════════════════════════════════
function initSidebarNav() {
  const links       = document.querySelectorAll('.nav-link');
  const views       = document.querySelectorAll('.view');
  const crumbLabel  = document.getElementById('breadcrumb-current');

  links.forEach(link => {
    link.addEventListener('click', () => {
      const target = link.dataset.view;
      if (!target) return;

      links.forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      views.forEach(v => v.classList.remove('active'));
      const targetView = document.getElementById(`view-${target}`);
      if (targetView) targetView.classList.add('active');

      if (crumbLabel) crumbLabel.textContent = link.dataset.label || link.textContent.trim();
    });
  });

  // Breadcrumb "Unidades" → volver al plan de estudio
  document.getElementById('breadcrumb-home')?.addEventListener('click', () => {
    document.querySelector('.nav-link[data-view="unidades"]').click();
  });
}

// ══════════════════════════════════════════════════════
// ACORDEÓN DE UNIDADES (chevron)
// ══════════════════════════════════════════════════════
function initAccordions() {
  document.querySelectorAll('.unit-chevron').forEach(btn => {
    btn.addEventListener('click', () => {
      const unit   = btn.dataset.unit;
      const detail = document.getElementById(`detail-${unit}`);
      const isOpen = detail.classList.toggle('open');
      btn.classList.toggle('open', isOpen);
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });
}

// ══════════════════════════════════════════════════════
// SEMANAS → abren el modal
// ══════════════════════════════════════════════════════
function initWeekBoxes() {
  document.querySelectorAll('.week-box').forEach(box => {
    box.addEventListener('click', e => {
      e.stopPropagation();
      openWeekModal(box);
    });
  });
}

// ══════════════════════════════════════════════════════
// MODAL DE SEMANA
// ══════════════════════════════════════════════════════
function initWeekModal() {
  const overlay   = document.getElementById('modal-overlay');
  const closeBtn  = document.getElementById('modal-close');
  const toggleBtn = document.getElementById('modal-toggle-complete');
  const addDocBtn = document.getElementById('modal-add-doc');

  overlay.addEventListener('click', e => { if (e.target === overlay) closeWeekModal(); });
  closeBtn.addEventListener('click', closeWeekModal);

  toggleBtn.addEventListener('click', () => {
    if (!activeWeekBox) return;
    const now = activeWeekBox.classList.toggle('completed');
    toggleBtn.textContent = now ? 'Marcar como pendiente' : 'Marcar como completada';
    updateProgress();
  });

  addDocBtn.addEventListener('click', () => {
    if (activeWeekNumber) openDocModal(activeWeekNumber);
  });
}

function openWeekModal(box) {
  activeWeekBox    = box;
  activeWeekNumber = box.dataset.week;

  // Determinar unidad para colores
  const unitClass  = getUnitClass(box);
  const unitName   = getUnitName(box);
  const weekLabel  = box.querySelector('.wlabel').textContent;
  const isComplete = box.classList.contains('completed');

  // Rellenar modal
  document.getElementById('modal-icon').className  = `modal-icon ${unitClass}`;
  document.getElementById('modal-icon').textContent = getUnitEmoji(unitClass);
  document.getElementById('modal-title').textContent = weekLabel;
  document.getElementById('modal-desc').textContent  =
    `Contenido de "${unitName}" correspondiente a esta semana. Revisa los materiales y actividades asignadas.`;
  document.getElementById('modal-toggle-complete').textContent =
    isComplete ? 'Marcar como pendiente' : 'Marcar como completada';

  renderWeekDocs(activeWeekNumber);
  document.getElementById('modal-overlay').classList.add('open');
}

function closeWeekModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  activeWeekBox    = null;
  activeWeekNumber = null;
}

// Helpers para obtener unidad a partir del botón de semana
function getUnitClass(box) {
  const row = box.closest('.unit-row');
  if (!row) return 'u1';
  const banner = row.querySelector('.unit-banner');
  if (banner.classList.contains('unit-1-banner')) return 'u1';
  if (banner.classList.contains('unit-2-banner')) return 'u2';
  if (banner.classList.contains('unit-3-banner')) return 'u3';
  return 'u4';
}
function getUnitName(box) {
  const row = box.closest('.unit-row');
  return row?.querySelector('.unit-banner-name')?.textContent || '';
}
function getUnitEmoji(cls) {
  return { u1: '💡', u2: '💻', u3: '📋', u4: '🧩' }[cls] || '📚';
}

// ══════════════════════════════════════════════════════
// RENDER DOCUMENTOS DENTRO DEL MODAL DE SEMANA
// ══════════════════════════════════════════════════════
const DOC_TYPE_LABELS = { pdf: 'PDF', word: 'Word', excel: 'Excel', ppt: 'PPT', link: 'Link' };
const DOC_TYPE_ABBREV = { pdf: 'PDF', word: 'W', excel: 'X', ppt: 'P', link: '🔗' };

function renderWeekDocs(week) {
  const container = document.getElementById('modal-week-docs');
  if (!container) return;

  const docs = weekDocuments[week] || [];

  if (docs.length === 0) {
    container.innerHTML = '<div class="modal-docs-empty">Todavía no hay documentos para esta semana.</div>';
    return;
  }

  container.innerHTML = docs.map((doc, idx) => `
    <div class="week-doc">
      <a class="week-doc-link"
         href="${escAttr(doc.url)}"
         target="_blank"
         rel="noopener noreferrer"
         title="${escAttr(doc.name)} (${DOC_TYPE_LABELS[doc.type] || doc.type})">
        <span class="doc-type-icon ${doc.type}">${DOC_TYPE_ABBREV[doc.type] || '?'}</span>
        <span class="doc-name-text">${escHtml(doc.name)}</span>
        <span class="doc-type-badge">${DOC_TYPE_LABELS[doc.type] || doc.type}</span>
      </a>
      <button class="btn-borrar"
              data-week="${week}"
              data-idx="${idx}"
              type="button">Borrar</button>
    </div>
  `).join('');

  container.querySelectorAll('.btn-borrar').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const w   = btn.dataset.week;
      const idx = parseInt(btn.dataset.idx, 10);
      const doc = weekDocuments[w]?.[idx];
      if (!doc) return;
      if (!confirm(`¿Borrar "${doc.name}"? Esta acción no se puede deshacer.`)) return;
      weekDocuments[w].splice(idx, 1);
      saveDocuments();
      renderWeekDocs(w);
    });
  });
}

// ══════════════════════════════════════════════════════
// MODAL DE AGREGAR DOCUMENTO
// ══════════════════════════════════════════════════════
function initDocModal() {
  const overlay  = document.getElementById('doc-modal-overlay');
  const closeBtn = document.getElementById('doc-modal-close');
  const form     = document.getElementById('doc-form');
  const errMsg   = document.getElementById('doc-form-error');

  overlay.addEventListener('click', e => { if (e.target === overlay) closeDocModal(); });
  closeBtn.addEventListener('click', closeDocModal);

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!activeDocWeek) return;

    const name = document.getElementById('doc-name').value.trim();
    const type = document.getElementById('doc-type').value;
    const url  = document.getElementById('doc-url').value.trim();

    if (!name || !isValidUrl(url)) {
      errMsg.classList.add('show');
      return;
    }
    errMsg.classList.remove('show');

    if (!weekDocuments[activeDocWeek]) weekDocuments[activeDocWeek] = [];
    weekDocuments[activeDocWeek].push({ name, type, url });
    saveDocuments();

    renderWeekDocs(activeDocWeek);
    form.reset();
    closeDocModal();
  });
}

function openDocModal(week) {
  activeDocWeek = week;
  document.getElementById('doc-modal-title').textContent = `Agregar documento — Semana ${week}`;
  document.getElementById('doc-form-error').classList.remove('show');
  document.getElementById('doc-form').reset();
  document.getElementById('doc-modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('doc-name').focus(), 80);
}

function closeDocModal() {
  document.getElementById('doc-modal-overlay').classList.remove('open');
  activeDocWeek = null;
}

function isValidUrl(value) {
  try {
    const p = new URL(value);
    return p.protocol === 'http:' || p.protocol === 'https:';
  } catch { return false; }
}

// ══════════════════════════════════════════════════════
// PROGRESO GENERAL
// ══════════════════════════════════════════════════════
function updateProgress() {
  const completed = document.querySelectorAll('.week-box.completed').length;
  const pct       = Math.round((completed / TOTAL_WEEKS) * 100);

  document.getElementById('progress-percent').textContent  = `${pct}%`;
  document.getElementById('progress-fill').style.width     = `${pct}%`;
  document.getElementById('progress-detail').textContent   = `${completed} de ${TOTAL_WEEKS} semanas completadas`;
  const sbEl = document.getElementById('sb-completed');
  if (sbEl) sbEl.textContent = completed;
}

// ══════════════════════════════════════════════════════
// CERRAR SESIÓN
// ══════════════════════════════════════════════════════
function initLogout() {
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    if (confirm('¿Seguro que deseas cerrar sesión?')) {
      alert('Sesión cerrada (demo).');
    }
  });
}

// ══════════════════════════════════════════════════════
// UTILIDADES
// ══════════════════════════════════════════════════════
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}
function escAttr(str) {
  return escHtml(str).replace(/"/g, '&quot;');
}

