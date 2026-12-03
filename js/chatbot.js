// ===== 1. KONFIGURASI GROQ AI (TANPA API KEY DI KODE) =====
const GROQ_URL    = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL  = 'openai/gpt-oss-20b';
const STORAGE_KEY = 'masakapa_groq_api_key';

function getApiKey() {
  return localStorage.getItem(STORAGE_KEY) || '';
}

function setApiKey(key) {
  localStorage.setItem(STORAGE_KEY, key.trim());
}

// Menyimpan riwayat percakapan selama satu sesi
const chatHistoryMessages = [
  {
    role: 'system',
    content: 'Kamu adalah Chef Kost AI dari aplikasi MasakApa. Tugasmu membantu mahasiswa, anak kos, dan pengguna sehari-hari menemukan ide masakan hemat, pengganti (substitusi) bahan makanan yang tidak tersedia, takaran praktis, dan tips memasak. Jawab dalam bahasa Indonesia yang ramah, jelas, ringkas, dan mudah dipraktikkan.'
  }
];

// ===== 2. KIRIM PESAN KE GROQ =====
async function askGroq(promptText) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }

  chatHistoryMessages.push({ role: 'user', content: promptText });

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: chatHistoryMessages,
      temperature: 0.7
    })
  });

  if (!res.ok) {
    chatHistoryMessages.pop(); // Hapus pesan terakhir jika gagal
    throw new Error('API_ERROR');
  }

  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content
      || 'Maaf, AI tidak memberikan jawaban.';

  chatHistoryMessages.push({ role: 'assistant', content: reply });
  return reply;
}

// ===== 3. FUNGSI CHAT BERSAMA (DIPAKAI WIDGET & MODAL) =====
function addBubble(box, text, role) {
  const div = document.createElement('div');
  div.className   = `chat-bubble ${role}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop   = box.scrollHeight;
  return div;
}

async function sendChat(inputEl, historyEl, contextText = '') {
  const msg = inputEl.value.trim();
  if (!msg) return;

  addBubble(historyEl, msg, 'user');
  inputEl.value    = '';
  inputEl.disabled = true;

  // Tampilkan animasi titik-titik loading
  const loader = addBubble(historyEl, '', 'bot chat-loading');
  loader.innerHTML = '<span></span><span></span><span></span>';

  // Gabungkan konteks resep jika dikirim dari dalam modal
  const fullPrompt = contextText ? `${contextText}\nPertanyaan: ${msg}` : msg;

  try {
    const reply = await askGroq(fullPrompt);
    loader.remove();
    addBubble(historyEl, reply, 'bot');
  } catch (err) {
    loader.remove();
    if (err.message === 'NO_API_KEY') {
      addBubble(historyEl, 'API Key Groq belum diatur. Klik ikon ⚙️ di pojok atas chat untuk memasukkan API Key.', 'bot error');
      openApiKeyPanel();
    } else {
      addBubble(historyEl, 'Gagal terhubung ke server AI. Pastikan API Key valid dan koneksi internet stabil.', 'bot error');
    }
  } finally {
    inputEl.disabled = false;
    inputEl.focus();
  }
}

// ===== 4. UI PENGATURAN API KEY DI DALAM WIDGET CHAT =====
const chatWidget  = document.getElementById('chatWidget');
const chatToggle  = document.getElementById('chatToggle');
const chatInput   = document.getElementById('chatInput');
const chatHistory = document.getElementById('chatHistory');
const chatClose   = document.getElementById('chatClose');

let settingsPanel = null;

function openApiKeyPanel() {
  if (settingsPanel) settingsPanel.hidden = false;
}

function initApiKeySettings() {
  if (!chatWidget || !chatClose) return;

  // Buat tombol ikon ⚙️ di sebelah tombol tutup (X)
  const gearBtn = document.createElement('button');
  gearBtn.type      = 'button';
  gearBtn.title     = 'Pengaturan Groq API Key';
  gearBtn.textContent = '⚙️';
  gearBtn.style.cssText = 'background:transparent;border:none;cursor:pointer;font-size:15px;margin-right:6px;padding:2px 6px;border-radius:6px;';
  chatClose.parentNode.insertBefore(gearBtn, chatClose);

  // Buat panel input API Key di dalam widget chat
  settingsPanel = document.createElement('div');
  settingsPanel.hidden = Boolean(getApiKey()); // Otomatis terbuka jika belum ada key
  settingsPanel.style.cssText = 'padding:10px 12px;background:#f8faf8;border-bottom:1px solid #e2e8e2;font-size:12px;display:flex;flex-direction:column;gap:6px;';

  settingsPanel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;font-weight:600;color:#2d4a36;">
      <span>🔑 Pengaturan Groq API Key</span>
      <button type="button" id="closeApiPanel" style="background:none;border:none;cursor:pointer;font-size:12px;color:#666;">Tutup</button>
    </div>
    <div style="display:flex;gap:6px;">
      <input type="password" id="groqKeyInput" placeholder="Masukkan gsk_..." value="${getApiKey()}"
        style="flex:1;padding:6px 8px;border:1px solid #cbd5cb;border-radius:6px;font-size:12px;outline:none;" />
      <button type="button" id="saveGroqKeyBtn"
        style="padding:6px 10px;background:#2e6f40;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;font-weight:600;">
        Simpan
      </button>
    </div>
    <span id="apiKeyStatus" style="color:#4b6352;font-size:11px;">
      ${getApiKey() ? '✅ API Key tersimpan di browser.' : 'Masukkan API Key Groq untuk mengaktifkan AI.'}
    </span>
  `;

  // Sisipkan panel tepat sebelum area riwayat chat
  chatWidget.insertBefore(settingsPanel, chatHistory);

  const keyInput  = settingsPanel.querySelector('#groqKeyInput');
  const saveBtn   = settingsPanel.querySelector('#saveGroqKeyBtn');
  const closeBtn  = settingsPanel.querySelector('#closeApiPanel');
  const statusTxt = settingsPanel.querySelector('#apiKeyStatus');

  gearBtn.addEventListener('click', () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    if (!settingsPanel.hidden) keyInput.focus();
  });

  closeBtn.addEventListener('click', () => {
    settingsPanel.hidden = true;
  });

  saveBtn.addEventListener('click', () => {
    const val = keyInput.value.trim();
    if (!val) {
      localStorage.removeItem(STORAGE_KEY);
      statusTxt.textContent = '⚠️ API Key dihapus.';
      return;
    }
    setApiKey(val);
    statusTxt.textContent = '✅ API Key tersimpan di browser.';
    setTimeout(() => { settingsPanel.hidden = true; }, 600);
  });
}

// ===== 5. CHAT DI DALAM MODAL RESEP =====
function setupModalChat() {
  const input   = document.getElementById('modalChatInput');
  const history = document.getElementById('modalChatHistory');
  const sendBtn = document.getElementById('modalChatSend');

  const kirim = () => {
    const info = modalContext
      ? `[Resep: ${modalContext.recipeName} | Bahan kurang: ${modalContext.missingList || 'Tidak ada'} | Langkah aktif: ${modalContext.activeStep}]`
      : '';
    sendChat(input, history, info);
  };

  sendBtn.addEventListener('click', kirim);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') kirim(); });
}

// ===== 6. FLOATING CHATBOT (POJOK KANAN BAWAH) =====
function toggleChat(forceOpen) {
  const isOpen = forceOpen !== undefined ? forceOpen : chatWidget.hidden;
  chatWidget.hidden = !isOpen;
  if (isOpen) chatInput.focus();
}

initApiKeySettings();
chatToggle.addEventListener('click', () => toggleChat());
chatClose.addEventListener('click', () => toggleChat(false));
document.getElementById('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  sendChat(chatInput, chatHistory);
});