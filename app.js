const modelSelect = document.querySelector('#modelSelect');
const modelMenu = document.querySelector('#modelMenu');
const promptInput = document.querySelector('#promptInput');
const responsePanel = document.querySelector('#responsePanel');
const responseBody = document.querySelector('#responseBody');
const responseFooter = document.querySelector('.response-footer');
const sendButton = document.querySelector('#sendPrompt');
const thinkButton = document.querySelector('#thinkButton');
const statusLabel = document.querySelector('.live-status');
const themeToggle = document.querySelector('#themeToggle');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
let selectedModel = 'Sage 2.1';
let thinkDeeper = false;
let pending = false;
const conversation = [];

function applyTheme(theme, persist = false) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
  themeToggle.title = `Switch to ${isDark ? 'light' : 'dark'} mode`;
  themeColorMeta.setAttribute('content', '#0d0e16');
  if (persist) {
    try {
      localStorage.setItem('ravion-theme', isDark ? 'dark' : 'light');
    } catch {
      // The selected theme still applies for this page view when storage is unavailable.
    }
  }
}

applyTheme(document.documentElement.dataset.theme || 'light');
themeToggle.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
});

function setStatus(connected, label) {
  statusLabel.innerHTML = `<span class="${connected ? '' : 'status-offline'}"></span>${label}`;
}

async function checkConnection() {
  try {
    const response = await fetch('/api/chat', { headers: { Accept: 'application/json' } });
    const status = await response.json();
    if (status.configured) {
      setStatus(true, `AI connected · ${status.provider || 'Ready'}`);
    } else {
      setStatus(false, 'Add an API key to connect');
    }
  } catch {
    setStatus(false, 'AI endpoint unavailable');
  }
}
checkConnection();

modelSelect.addEventListener('click', () => {
  const isOpen = modelMenu.classList.toggle('open');
  modelSelect.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.model-select-wrap')) {
    modelMenu.classList.remove('open');
    modelSelect.setAttribute('aria-expanded', 'false');
  }
});

modelMenu.querySelectorAll('button').forEach((option) => {
  option.addEventListener('click', () => {
    selectedModel = option.dataset.model;
    modelSelect.innerHTML = `${selectedModel} <span>⌄</span>`;
    modelMenu.classList.remove('open');
    modelSelect.setAttribute('aria-expanded', 'false');
  });
});

thinkButton.addEventListener('click', () => {
  thinkDeeper = !thinkDeeper;
  thinkButton.classList.toggle('active', thinkDeeper);
  thinkButton.innerHTML = thinkDeeper ? '<span class="sparkle">✳</span> Think deeper · On' : '<span class="sparkle">✳</span> Think deeper';
});

document.querySelectorAll('.suggestion').forEach((button) => {
  button.addEventListener('click', () => {
    promptInput.value = button.dataset.prompt;
    promptInput.focus();
    promptInput.style.height = 'auto';
    promptInput.style.height = `${promptInput.scrollHeight}px`;
  });
});

function showError(message) {
  responsePanel.classList.add('visible');
  responseBody.textContent = message;
  responseBody.classList.add('response-error');
  responseFooter.textContent = 'Your message was not saved by Ravion.';
}

async function submitPrompt() {
  if (pending) return;
  const prompt = promptInput.value.trim();
  if (!prompt) {
    promptInput.focus();
    promptInput.placeholder = 'Go on—what are you thinking about?';
    return;
  }

  pending = true;
  sendButton.disabled = true;
  sendButton.innerHTML = '<span class="button-spinner"></span>';
  responsePanel.classList.add('visible');
  responseBody.classList.remove('response-error');
  responseBody.textContent = 'Thinking this through…';
  responseFooter.textContent = 'Connecting securely to your AI provider';
  document.querySelector('.response-model').textContent = `· ${selectedModel}`;
  const currentConversation = [...conversation, { role: 'user', content: prompt }].slice(-20);
  const requestController = new AbortController();
  const requestTimeout = setTimeout(() => requestController.abort(), 65000);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ model: selectedModel, messages: currentConversation, thinkDeeper }),
      signal: requestController.signal,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    conversation.push({ role: 'user', content: prompt }, { role: 'assistant', content: result.answer });
    if (conversation.length > 20) conversation.splice(0, conversation.length - 20);
    responseBody.textContent = result.answer;
    promptInput.value = '';
    promptInput.style.height = '';
    responseFooter.textContent = 'Powered by your configured AI provider · Ravion does not store chat history';
  } catch (error) {
    showError(error.name === 'AbortError'
      ? 'The provider took too long to respond. Try again with a shorter prompt.'
      : error.message || 'Something went wrong. Please try again.');
  } finally {
    clearTimeout(requestTimeout);
    pending = false;
    sendButton.disabled = false;
    sendButton.textContent = '↑';
  }
}

sendButton.addEventListener('click', submitPrompt);
promptInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submitPrompt();
  }
});
document.querySelector('.response-close').addEventListener('click', () => responsePanel.classList.remove('visible'));

const attachButton = document.querySelector('.icon-button');
attachButton.title = 'File attachments are not supported yet';
attachButton.addEventListener('click', () => {
  showError('File uploads are not supported yet. You can still send your question as text.');
});

const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');
menuToggle.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
});
mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}));
