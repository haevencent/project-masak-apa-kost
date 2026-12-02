// ===== 1. DATA & STATE UTAMA =====
let allRecipes     = [];
let allIngredients = [];
let selected       = new Set();
let activeCategory = 'Semua';
let searchQuery    = '';
let modalContext   = null;

const STAPLE_KEYWORDS = ['garam', 'merica', 'gula', 'minyak', 'air', 'kaldu', 'mentega', 'margarin', 'tepung'];

// ===== 2. AMBIL DATA DARI JSON SAAT WEB DIBUKA =====
async function init() {
  const res  = await fetch('data/recipes.json');
  const data = await res.json();

  allIngredients = data.ingredients;
  allRecipes     = data.recipes;

  document.getElementById('statRecipes').textContent     = allRecipes.length;
  document.getElementById('statIngredients').textContent = allIngredients.length;

  renderIngredients();
  renderFilterBar();
  renderRecipes();
}

// ===== 3. DAFTAR BAHAN TERKELOMPOK DI SIDEBAR =====
function renderIngredients() {
  const list   = document.getElementById('ingredientList');
  const groups = [...new Set(allIngredients.map(i => i.group || 'Lainnya'))];

  list.innerHTML = groups.map(groupName => {
    const items = allIngredients.filter(i => (i.group || 'Lainnya') === groupName);
    return `
      <div class="ingredient-group">
        <p class="ingredient-group-title">${groupName}</p>
        <div class="ingredient-group-items">
          ${items.map(ing => `
            <label class="ingredient-item ${selected.has(ing.id) ? 'checked' : ''}">
              <input type="checkbox" value="${ing.id}" ${selected.has(ing.id) ? 'checked' : ''} />
              ${ing.label}
            </label>
          `).join('')}
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('input').forEach(cb => {
    cb.addEventListener('change', () => {
      cb.checked ? selected.add(cb.value) : selected.delete(cb.value);
      cb.closest('.ingredient-item').classList.toggle('checked', cb.checked);
      updateBadge();
      renderRecipes();
    });
  });
}

// ===== 4. TOMBOL FILTER KATEGORI =====
function renderFilterBar() {
  const categories = ['Semua', ...new Set(allRecipes.map(r => r.category))];
  const bar = document.getElementById('filterBar');

  bar.innerHTML = categories.map(cat => `
    <button class="chip ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">${cat}</button>
  `).join('');

  bar.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      bar.querySelectorAll('.chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderRecipes();
    });
  });
}

// ===== 5. HITUNG SKOR KECOCOKAN & TAMPILKAN KARTU RESEP =====
function getScore(recipe) {
  if (!selected.size) return { score: 0, matched: 0, missing: recipe.ingredients.length };
  const matched = recipe.ingredients.filter(id => selected.has(id)).length;
  const score   = Math.round((matched / recipe.ingredients.length) * 100);
  return { score, matched, missing: recipe.ingredients.length - matched };
}

function renderRecipes() {
  const grid  = document.getElementById('recipeGrid');
  const empty = document.getElementById('emptyState');
  const label = document.getElementById('resultsLabel');

  let list = allRecipes
    .map(r => ({ ...r, ...getScore(r) }))
    .sort((a, b) => (b.score - a.score) || (b.matched - a.matched) || (a.missing - b.missing));

  if (activeCategory !== 'Semua') list = list.filter(r => r.category === activeCategory);
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.ingredients.some(id => getLabel(id).toLowerCase().includes(q))
    );
  }

  empty.hidden      = list.length > 0;
  label.textContent = !list.length ? '' : selected.size
    ? `${list.length} resep — diurutkan berdasarkan kecocokan bahan`
    : `${list.length} resep tersedia`;

  grid.innerHTML = list.map(r => `
    <article class="card" data-id="${r.id}">
      <div class="card-img-wrap">
        <img class="card-img" src="${r.image}" alt="${r.name}" loading="lazy"
             onerror="this.style.display='none';this.nextElementSibling.hidden=false" />
        <div class="card-img-placeholder" hidden>${r.name}</div>
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span class="cat">${r.category}</span>
          <span>${r.time}</span>
        </div>
        <h3 class="card-name">${r.name}</h3>
        ${selected.size ? `
          <div class="score-row">
            <div class="score-bar-wrap"><div class="score-bar-fill" style="width:${r.score}%"></div></div>
            <span class="score-label">${r.score}%</span>
          </div>` : ''}
        <div class="ing-tags">
          ${r.ingredients.map(id => `
            <span class="ing-tag ${selected.has(id) ? 'have' : 'missing'}">${getLabel(id)}</span>
          `).join('')}
        </div>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.card').forEach(card => {
    card.addEventListener('click', () => openModal(card.dataset.id));
  });
}

// ===== 6. POP-UP DETAIL RESEP =====
function isStaple(id) {
  const lower = id.toLowerCase();
  return lower.startsWith('_') || STAPLE_KEYWORDS.some(k => lower.includes(k));
}

function openModal(id) {
  const r = allRecipes.find(item => String(item.id) === String(id));
  if (!r) return;

  const { score }   = getScore(r);
  const missingList = r.ingredients.filter(i => !selected.has(i)).map(getLabel).join(', ');

  const ingRows = r.ingredientDetails.map(item => {
    const status = selected.has(item.id) ? 'have' : isStaple(item.id) ? 'staple' : 'missing';
    const text   = status === 'have' ? 'Tersedia' : status === 'staple' ? 'Bumbu Dasar' : 'Kurang';
    const icon   = status === 'have' ? '✓' : status === 'staple' ? '·' : '✗';
    return `
      <li class="ing-row ${status}">
        <span class="ing-check">${icon}</span>
        <span class="ing-name">${item.label} <span class="ing-amount">${item.amount}</span></span>
        <span class="ing-status-badge ${status}">${text}</span>
      </li>`;
  }).join('');

  document.getElementById('modalContent').innerHTML = `
    <div class="modal-img-wrap">
      <button class="modal-close" id="modalClose">&times;</button>
      <img class="modal-img" src="${r.image}" alt="${r.name}"
           onerror="this.style.display='none';this.nextElementSibling.hidden=false" />
      <div class="modal-img-placeholder" hidden>${r.name}</div>
    </div>
    <div class="modal-body">
      <h2>${r.name}</h2>
      <div class="modal-meta">
        <span class="cat">${r.category}</span>
        <span>${r.time}</span>
        ${selected.size ? `<span style="color:var(--green);font-weight:600">Cocok ${score}%</span>` : ''}
      </div>
      <a href="${r.sourceUrl}" target="_blank" rel="noopener" class="source-badge">Referensi: ${r.sourceName}</a>

      <p class="modal-section-title">Takaran Bahan</p>
      <ul class="ingredient-detail-list">${ingRows}</ul>

      <p class="modal-section-title">Langkah Memasak</p>
      <div class="cook-mode" id="cookMode"></div>

      <p class="modal-section-title">Asisten Masak Live</p>
      <div class="modal-chat">
        <div class="modal-chat-history" id="modalChatHistory">
          <div class="chat-bubble bot">Tanya apa saja soal resep ini — saya sudah tahu konteksnya.</div>
        </div>
        <div class="modal-chat-form">
          <input id="modalChatInput" class="chat-input" type="text" placeholder="Tanya tentang resep ini..." />
          <button id="modalChatSend" class="chat-send" type="button" aria-label="Kirim">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </div>
      </div>
    </div>`;

  modalContext = { recipeName: r.name, missingList, activeStep: r.steps[0] };

  mountCookMode(r.steps, document.getElementById('cookMode'));
  if (typeof setupModalChat === 'function') setupModalChat();

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modal').hidden = false;
}

function closeModal() {
  window.speechSynthesis?.cancel();
  document.getElementById('modal').hidden = true;
}

// ===== 7. MODE MEMASAK STEP-BY-STEP + SUARA INDONESIA =====
function mountCookMode(steps, container) {
  let step = 0;
  const done = new Set();

  function render() {
    const pct     = Math.round((done.size / steps.length) * 100);
    const allDone = done.size === steps.length;
    if (modalContext) modalContext.activeStep = allDone ? '' : steps[step];

    container.innerHTML = `
      <div class="cook-progress-row">
        <span class="cook-progress-label">Langkah ${allDone ? steps.length : step + 1} dari ${steps.length}</span>
        <div class="cook-progress-bar-wrap"><div class="cook-progress-bar-fill" style="width:${pct}%"></div></div>
        <span class="cook-progress-label">${pct}%</span>
      </div>
      <ol class="cook-steps-list">
        ${steps.map((s, i) => `
          <li class="cook-step ${i === step && !allDone ? 'active' : ''} ${done.has(i) ? 'done-step' : ''}" data-idx="${i}">
            <span class="cook-step-num">${done.has(i) ? '✓' : i + 1}</span>
            <span class="cook-step-text">${s}</span>
          </li>`).join('')}
      </ol>
      ${allDone ? `<div class="cook-done-banner">Selesai! Selamat menikmati masakan kamu.</div>` : `
        <div class="cook-nav">
          <button class="cook-btn" id="cookPrev" ${step === 0 ? 'disabled' : ''}>Sebelumnya</button>
          <button class="cook-btn primary ${step === steps.length - 1 ? 'finish' : ''}" id="cookNext">
            ${step === steps.length - 1 ? 'Selesai Masak' : 'Langkah Berikutnya'}
          </button>
          <button class="cook-btn speak-btn" id="cookSpeak">Bacakan</button>
        </div>`}`;

    container.querySelector('#cookPrev')?.addEventListener('click', () => { step--; render(); });
    container.querySelector('#cookNext')?.addEventListener('click', () => { done.add(step); if (step < steps.length - 1) step++; render(); });
    container.querySelector('#cookSpeak')?.addEventListener('click', () => speakIndonesian(steps[step]));
    container.querySelectorAll('.cook-step').forEach(el => {
      el.addEventListener('click', () => { step = Number(el.dataset.idx); render(); });
    });
  }
  render();
}

let cachedVoices = [];

function loadVoices() {
  if (!window.speechSynthesis) return;
  cachedVoices = window.speechSynthesis.getVoices();
}

if (window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function speakIndonesian(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();

  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis.getVoices();
  const indoVoice = voices.find(v => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    const name = v.name.toLowerCase();
    return lang.startsWith('id') || lang.startsWith('in-id') || name.includes('indonesia');
  });

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang  = indoVoice ? indoVoice.lang : 'id-ID';
  if (indoVoice) utter.voice = indoVoice;
  utter.rate  = 0.95;

  window.speechSynthesis.speak(utter);
}

// ===== 8. EVENT TOMBOL & PENCARIAN =====
function getLabel(id) {
  return allIngredients.find(x => x.id === id)?.label || id;
}

function updateBadge() {
  const badge = document.getElementById('toggleBadge');
  badge.textContent = selected.size;
  badge.hidden = selected.size === 0;
  document.getElementById('selectedCount').textContent = `${selected.size} bahan dipilih`;
}

document.getElementById('resetBtn').addEventListener('click', () => {
  selected.clear(); renderIngredients(); updateBadge(); renderRecipes();
});

document.getElementById('heroSearch').addEventListener('input', e => {
  searchQuery = e.target.value.trim();
  renderRecipes();
  if (searchQuery) document.getElementById('workspace').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('heroAiBtn').addEventListener('click', () => toggleChat(true));
document.getElementById('modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

document.getElementById('toggleSidebar').addEventListener('click', () => {
  const open = document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('backdrop').classList.toggle('show', open);
});
document.getElementById('backdrop').addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('backdrop').classList.remove('show');
});

init();