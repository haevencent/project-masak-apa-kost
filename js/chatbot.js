// ===== 1. KONFIGURASI LANGFLOW (VIA NGROK) =====
const LANGFLOW_URL = 'https://connected-preset-showdown.ngrok-free.dev/api/v1/run/fd006b0b-db15-45b8-a1c3-83d6b070eb51';
const API_KEY      = 'sk-eqCwCMQjDNyvAA1QnnKKhhlZW7xD6PUUmjTo8G_C-0A';
const SESSION_ID   = 'session-' + Date.now();

// ===== 2. KIRIM PESAN KE LANGFLOW =====
async function askLangflow(promptText) {
  const res = await fetch(LANGFLOW_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'ngrok-skip-browser-warning': 'true'
    },
    body: JSON.stringify({
      output_type: 'chat',
      input_type:  'chat',
      input_value: promptText,
      session_id:  SESSION_ID
    })
  });

  if (!res.ok) throw new Error('Server error');
  const data = await res.json();

  // Ambil teks balasan dari struktur JSON Langflow
  return data?.outputs?.[0]?.outputs?.[0]?.results?.message?.text
      || data?.outputs?.[0]?.outputs?.[0]?.artifacts?.message
      || 'Maaf, AI tidak memberikan jawaban.';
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
    const reply = await askLangflow(fullPrompt);
    loader.remove();
    addBubble(historyEl, reply, 'bot');
  } catch {
    loader.remove();
    addBubble(historyEl, 'Gagal terhubung ke Langflow. Pastikan Langflow dan ngrok di laptop menyala.', 'bot error');
  } finally {
    inputEl.disabled = false;
    inputEl.focus();
  }
}

// ===== 4. CHAT DI DALAM MODAL RESEP =====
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

// ===== 5. FLOATING CHATBOT (POJOK KANAN BAWAH) =====
const chatWidget  = document.getElementById('chatWidget');
const chatToggle  = document.getElementById('chatToggle');
const chatInput   = document.getElementById('chatInput');
const chatHistory = document.getElementById('chatHistory');

function toggleChat(forceOpen) {
  const isOpen = forceOpen !== undefined ? forceOpen : chatWidget.hidden;
  chatWidget.hidden = !isOpen;
  if (isOpen) chatInput.focus();
}

chatToggle.addEventListener('click', () => toggleChat());
document.getElementById('chatClose').addEventListener('click', () => toggleChat(false));
document.getElementById('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  sendChat(chatInput, chatHistory);
});