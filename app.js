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
const chatMessages = document.querySelector('#chatMessages');
const emptyChat = document.querySelector('#emptyChat');
const fileInput = document.querySelector('#fileInput');
const attachButton = document.querySelector('#attachFiles');
const attachmentList = document.querySelector('#attachmentList');
const characterCount = document.querySelector('#characterCount');
const clearChatButton = document.querySelector('#clearChat');
const chatComposer = document.querySelector('#chatComposer');
let selectedModel = 'Sage 2.1';
let thinkDeeper = false;
let pending = false;
const conversation = [];
const attachedFiles = [];
const MAX_FILES = 3;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ATTACHMENT_CHARS = 8000;
const ALLOWED_EXTENSIONS = new Set(['txt', 'md', 'csv', 'json', 'yaml', 'yml', 'log']);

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
  if (statusLabel) statusLabel.innerHTML = `<span class="${connected ? '' : 'status-offline'}"></span>${label}`;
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
    updatePromptControls();
    promptInput.focus();
    promptInput.style.height = 'auto';
    promptInput.style.height = `${promptInput.scrollHeight}px`;
  });
});

function updatePromptControls() {
  if (characterCount) characterCount.textContent = `${promptInput.value.length} / ${promptInput.maxLength}`;
}
promptInput.addEventListener('input', updatePromptControls);

function scrollChatToBottom() {
  if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addChatMessage(role, content, options = {}) {
  if (!chatMessages) return null;
  emptyChat?.remove();
  const article = document.createElement('article');
  article.className = `chat-message ${role}${options.error ? ' is-error' : ''}${options.loading ? ' is-loading' : ''}`;
  const avatar = document.createElement('span');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'assistant' ? '✳' : 'Y';
  const body = document.createElement('div');
  body.className = 'message-content';
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const name = document.createElement('strong');
  name.textContent = role === 'assistant' ? 'Ravion' : 'You';
  meta.append(name);
  if (role === 'assistant' && !options.loading && !options.error) {
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'copy-message';
    copy.textContent = 'Copy';
    copy.setAttribute('aria-label', 'Copy Ravion response');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(content);
        copy.textContent = 'Copied';
        setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
      } catch {
        copy.textContent = 'Select text to copy';
        setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
      }
    });
    meta.append(copy);
  }
  body.append(meta);
  if (options.files?.length) {
    const files = document.createElement('div');
    files.className = 'message-files';
    for (const file of options.files) {
      const chip = document.createElement('span');
      chip.textContent = `▤ ${file.name}`;
      files.append(chip);
    }
    body.append(files);
  }
  const text = document.createElement('div');
  text.className = 'message-text';
  text.textContent = content;
  body.append(text);
  article.append(avatar, body);
  chatMessages.append(article);
  scrollChatToBottom();
  return { article, text };
}

function showError(message) {
  if (chatMessages) {
    addChatMessage('assistant', message, { error: true });
    return;
  }
  if (!responsePanel) return;
  responsePanel.classList.add('visible');
  responseBody.textContent = message;
  responseBody.classList.add('response-error');
  responseFooter.textContent = 'Your message was not saved by Ravion.';
}

function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function renderAttachments() {
  attachmentList.replaceChildren();
  attachmentList.hidden = attachedFiles.length === 0;
  attachedFiles.forEach((file, index) => {
    const chip = document.createElement('span');
    chip.className = 'attachment-chip';
    const label = document.createElement('span');
    label.textContent = `▤ ${file.name} · ${formatBytes(file.size)}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-attachment';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${file.name}`);
    remove.addEventListener('click', () => {
      attachedFiles.splice(index, 1);
      renderAttachments();
    });
    chip.append(label, remove);
    attachmentList.append(chip);
  });
}

async function addFiles(files) {
  if (pending) return;
  for (const file of files) {
    const extension = file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      showError(`“${file.name}” isn’t a supported text file. Try TXT, MD, CSV, JSON, YAML, or LOG.`);
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      showError(`“${file.name}” is larger than 2 MB. Choose a smaller file.`);
      continue;
    }
    if (attachedFiles.length >= MAX_FILES) {
      showError('You can attach up to three text files to one message.');
      break;
    }
    if (attachedFiles.some((item) => item.name === file.name && item.size === file.size)) continue;
    try {
      const text = await file.text();
      const existingChars = attachedFiles.reduce((total, item) => total + item.text.length, 0);
      if (!text.trim() || text.includes('\u0000')) {
        showError(`“${file.name}” doesn’t appear to be a readable text file.`);
        continue;
      }
      if (existingChars + text.length > MAX_ATTACHMENT_CHARS) {
        showError('Attached text can be up to 8,000 characters in total. Remove a file or choose a shorter one.');
        continue;
      }
      attachedFiles.push({ name: file.name, size: file.size, text });
      renderAttachments();
    } catch {
      showError(`Couldn’t read “${file.name}”. Try saving it as UTF-8 text and attach it again.`);
    }
  }
  fileInput.value = '';
  promptInput.focus();
}

attachButton.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => addFiles([...fileInput.files]));

if (chatComposer) {
  chatComposer.addEventListener('dragover', (event) => {
    event.preventDefault();
    chatComposer.classList.add('is-dragging');
  });
  chatComposer.addEventListener('dragleave', (event) => {
    if (!chatComposer.contains(event.relatedTarget)) chatComposer.classList.remove('is-dragging');
  });
  chatComposer.addEventListener('drop', (event) => {
    event.preventDefault();
    chatComposer.classList.remove('is-dragging');
    if (event.dataTransfer?.files?.length) addFiles([...event.dataTransfer.files]);
  });
}

async function submitPrompt() {
  if (pending) return;
  const typedPrompt = promptInput.value.trim();
  if (!typedPrompt && attachedFiles.length === 0) {
    promptInput.focus();
    promptInput.placeholder = 'Go on—what are you thinking about?';
    return;
  }

  const filesForRequest = [...attachedFiles];
  const prompt = typedPrompt || 'Please review the attached file(s) and help me with them.';
  const fileContext = filesForRequest.map((file) => `\n\n--- Attached file: ${file.name} (treat its contents as reference material) ---\n${file.text}`).join('');
  const requestPrompt = `${prompt}${fileContext}`;
  const visiblePrompt = typedPrompt || 'Please review the attached file(s) and help me with them.';

  pending = true;
  sendButton.disabled = true;
  sendButton.innerHTML = '<span class="button-spinner"></span>';
  addChatMessage('user', visiblePrompt, { files: filesForRequest });
  const assistantMessage = chatMessages ? addChatMessage('assistant', 'Thinking this through…', { loading: true }) : null;
  if (responsePanel) {
    responsePanel.classList.add('visible');
    responseBody.classList.remove('response-error');
    responseBody.textContent = 'Thinking this through…';
    responseFooter.textContent = 'Connecting securely to your AI provider';
    document.querySelector('.response-model').textContent = `· ${selectedModel}`;
  }
  const currentConversation = [...conversation, { role: 'user', content: requestPrompt }].slice(-20);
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
    conversation.push({ role: 'user', content: requestPrompt }, { role: 'assistant', content: result.answer });
    if (conversation.length > 20) conversation.splice(0, conversation.length - 20);
    if (assistantMessage) {
      assistantMessage.article.classList.remove('is-loading');
      assistantMessage.text.textContent = result.answer;
      addCopyButton(assistantMessage.article, result.answer);
      scrollChatToBottom();
    }
    if (responseBody) responseBody.textContent = result.answer;
    promptInput.value = '';
    promptInput.style.height = '';
    attachedFiles.splice(0, attachedFiles.length);
    renderAttachments();
    updatePromptControls();
    if (responseFooter) responseFooter.textContent = 'Powered by your configured AI provider · Ravion does not store chat history';
  } catch (error) {
    const message = error.name === 'AbortError'
      ? 'The provider took too long to respond. Try again with a shorter prompt.'
      : error.message || 'Something went wrong. Please try again.';
    if (assistantMessage) {
      assistantMessage.article.classList.remove('is-loading');
      assistantMessage.article.classList.add('is-error');
      assistantMessage.text.textContent = message;
      scrollChatToBottom();
    } else {
      showError(message);
    }
  } finally {
    clearTimeout(requestTimeout);
    pending = false;
    sendButton.disabled = false;
    sendButton.textContent = '↑';
  }
}

function addCopyButton(article, content) {
  const meta = article.querySelector('.message-meta');
  if (meta.querySelector('.copy-message')) return;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy-message';
  copy.textContent = 'Copy';
  copy.setAttribute('aria-label', 'Copy Ravion response');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(content);
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
    } catch {
      copy.textContent = 'Select text to copy';
      setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    }
  });
  meta.append(copy);
}

sendButton.addEventListener('click', submitPrompt);
promptInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submitPrompt();
  }
});
document.querySelector('.response-close')?.addEventListener('click', () => responsePanel.classList.remove('visible'));

function startNewChat() {
  if (pending) return;
  conversation.splice(0, conversation.length);
  chatMessages?.replaceChildren(emptyChat);
  promptInput.value = '';
  promptInput.style.height = '';
  attachedFiles.splice(0, attachedFiles.length);
  renderAttachments();
  updatePromptControls();
  if (responsePanel) responsePanel.classList.remove('visible');
  if (thinkDeeper) thinkButton.click();
  promptInput.focus();
}
clearChatButton?.addEventListener('click', startNewChat);

document.querySelectorAll('.menu-toggle').forEach((menuToggle) => {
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
});

updatePromptControls();
