const modelSelect = document.querySelector('#modelSelect');
const modelMenu = document.querySelector('#modelMenu');
const promptInput = document.querySelector('#promptInput');
const voiceInputButton = document.querySelector('#voiceInput');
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
const historyToggle = document.querySelector('#historyToggle');
const historyMenu = document.querySelector('#historyMenu');
const exportButtons = [document.querySelector('#exportChat'), document.querySelector('#exportChatDesktop')].filter(Boolean);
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
const CHAT_STORAGE_KEY = 'ravion-local-chats-v1';
const MAX_SAVED_CHATS = 8;
const VALID_MODELS = new Set(['Sage 2.1', 'Spark 1.4', 'Atlas 3.0']);
const savedChats = loadSavedChats();
let activeSessionId = '';
let displayHistory = [];
let activeRequestController = null;
let lastRequestData = null;

function loadSavedChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((chat) => chat && typeof chat.id === 'string' && typeof chat.title === 'string'
      && Array.isArray(chat.conversation) && Array.isArray(chat.transcript))
      .map((chat) => ({
        ...chat,
        title: chat.title.slice(0, 42),
        model: VALID_MODELS.has(chat.model) ? chat.model : 'Sage 2.1',
        conversation: chat.conversation.filter((message) => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string').slice(-20),
        transcript: chat.transcript.filter((message) => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string').slice(-30),
      }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, MAX_SAVED_CHATS);
  } catch {
    return [];
  }
}

function persistSavedChats() {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(savedChats.slice(0, MAX_SAVED_CHATS)));
  } catch {
    // Browsing and sending still work if browser storage is disabled or full.
  }
}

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

function setStatus(online) {
  if (!statusLabel) return;
  const indicator = statusLabel.querySelector('span') || document.createElement('span');
  indicator.classList.toggle('status-offline', !online);
  statusLabel.replaceChildren(indicator, document.createTextNode(online ? 'Online' : 'Offline'));
}

async function checkConnection() {
  try {
    const response = await fetch('/api/chat', { headers: { Accept: 'application/json' } });
    const status = await response.json();
    setStatus(response.ok && (status.online === true || status.configured === true));
  } catch {
    setStatus(false);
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

const HOME_PROMPT_KEY = 'ravion-pending-prompt-v1';

function sendHomePromptToChat(prompt) {
  try {
    sessionStorage.setItem(HOME_PROMPT_KEY, JSON.stringify({
      prompt, model: selectedModel, thinkDeeper,
      files: attachedFiles.map(({ name, size, text }) => ({ name, size, text })),
    }));
    window.location.assign('/chat');
    return true;
  } catch {
    showError('Could not open chat right now. Please try again.');
    return false;
  }
}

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

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let speechRecognition = null;
let voiceBaseText = '';
if (voiceInputButton && SpeechRecognition) {
  speechRecognition = new SpeechRecognition();
  speechRecognition.lang = navigator.language || 'en-US';
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;
  speechRecognition.onstart = () => {
    voiceInputButton.classList.add('is-listening');
    voiceInputButton.setAttribute('aria-label', 'Stop voice input');
    voiceInputButton.title = 'Stop voice input';
  };
  speechRecognition.onresult = (event) => {
    const spoken = [...event.results].map((result) => result[0].transcript.trim()).filter(Boolean).join(' ');
    promptInput.value = `${voiceBaseText}${voiceBaseText && spoken ? ' ' : ''}${spoken}`.slice(0, promptInput.maxLength);
    updatePromptControls();
    promptInput.style.height = 'auto';
    promptInput.style.height = `${promptInput.scrollHeight}px`;
  };
  speechRecognition.onerror = (event) => {
    if (event.error !== 'no-speech' && event.error !== 'aborted') showError('Voice input could not start. Check microphone permission and try again.');
  };
  speechRecognition.onend = () => {
    voiceInputButton.classList.remove('is-listening');
    voiceInputButton.setAttribute('aria-label', 'Start voice input');
    voiceInputButton.title = 'Dictate a message';
  };
  voiceInputButton.addEventListener('click', () => {
    if (voiceInputButton.classList.contains('is-listening')) {
      speechRecognition.stop();
      return;
    }
    voiceBaseText = promptInput.value.trim();
    try { speechRecognition.start(); } catch { /* Ignore duplicate starts while the browser is starting recognition. */ }
  });
} else if (voiceInputButton) {
  voiceInputButton.disabled = true;
  voiceInputButton.title = 'Voice input is not supported by this browser';
  voiceInputButton.setAttribute('aria-label', 'Voice input is not supported by this browser');
}

function scrollChatToBottom() {
  if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendInlineMarkdown(parent, source) {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    if (match.index > cursor) parent.append(document.createTextNode(source.slice(cursor, match.index)));
    const token = match[0];
    let node;
    const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/i);
    if (link) {
      try {
        const url = new URL(link[2]);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsafe link');
        node = document.createElement('a');
        node.href = url.href;
        node.target = '_blank';
        node.rel = 'noopener noreferrer';
        node.textContent = link[1];
      } catch {
        node = document.createTextNode(token);
      }
    } else {
      const isCode = token.startsWith('`');
      node = document.createElement(isCode ? 'code' : token.startsWith('**') || token.startsWith('__') ? 'strong' : token.startsWith('~~') ? 'del' : 'em');
      node.textContent = token.slice(isCode ? 1 : token.startsWith('**') || token.startsWith('__') ? 2 : 1, isCode ? -1 : token.startsWith('**') || token.startsWith('__') ? -2 : -1);
    }
    parent.append(node);
    cursor = match.index + token.length;
  }
  if (cursor < source.length) parent.append(document.createTextNode(source.slice(cursor)));
}

function renderMarkdown(target, source) {
  const fragment = document.createDocumentFragment();
  const lines = String(source).replace(/\r/g, '').split('\n');
  let paragraph = [];
  let list = null;
  let codeLines = null;
  let codeLanguage = '';
  const flushParagraph = () => {
    if (!paragraph.length) return;
    const p = document.createElement('p');
    appendInlineMarkdown(p, paragraph.join(' '));
    fragment.append(p);
    paragraph = [];
  };
  const closeList = () => { list = null; };
  const appendListItem = (tag, text) => {
    if (!list || list.tagName.toLowerCase() !== tag) {
      closeList();
      list = document.createElement(tag);
      fragment.append(list);
    }
    const item = document.createElement('li');
    appendInlineMarkdown(item, text);
    list.append(item);
  };

  for (const line of lines) {
    if (codeLines) {
      if (/^\s*```/.test(line)) {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        if (codeLanguage) code.className = `language-${codeLanguage.replace(/[^\w+-]/g, '')}`;
        code.textContent = codeLines.join('\n');
        pre.append(code);
        fragment.append(pre);
        codeLines = null;
        codeLanguage = '';
      } else codeLines.push(line);
      continue;
    }
    const fence = line.match(/^\s*```\s*([\w+-]*)/);
    if (fence) {
      flushParagraph(); closeList();
      codeLines = [];
      codeLanguage = fence[1];
      continue;
    }
    if (!line.trim()) { flushParagraph(); closeList(); continue; }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph(); closeList();
      const h = document.createElement(`h${heading[1].length}`);
      appendInlineMarkdown(h, heading[2]);
      fragment.append(h);
      continue;
    }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    if (unordered) { flushParagraph(); appendListItem('ul', unordered[1]); continue; }
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (ordered) { flushParagraph(); appendListItem('ol', ordered[1]); continue; }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushParagraph(); closeList();
      const blockquote = document.createElement('blockquote');
      appendInlineMarkdown(blockquote, quote[1]);
      fragment.append(blockquote);
      continue;
    }
    closeList();
    paragraph.push(line.trim());
  }
  if (codeLines) {
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    if (codeLanguage) code.className = `language-${codeLanguage.replace(/[^\w+-]/g, '')}`;
    code.textContent = codeLines.join('\n');
    pre.append(code);
    fragment.append(pre);
  }
  flushParagraph();
  target.replaceChildren(fragment);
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

function saveActiveSession() {
  if (!displayHistory.length) return;
  if (!activeSessionId) activeSessionId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const firstUser = displayHistory.find((message) => message.role === 'user');
  const title = (firstUser?.content || 'New chat').replace(/\s+/g, ' ').slice(0, 42);
  const session = {
    id: activeSessionId,
    title: title || 'New chat',
    updatedAt: Date.now(),
    model: selectedModel,
    thinkDeeper,
    conversation: conversation.slice(-20),
    transcript: displayHistory.slice(-30),
  };
  const existingIndex = savedChats.findIndex((chat) => chat.id === activeSessionId);
  if (existingIndex >= 0) savedChats.splice(existingIndex, 1);
  savedChats.unshift(session);
  savedChats.splice(MAX_SAVED_CHATS);
  persistSavedChats();
  renderSavedChats();
}

function renderSavedChats() {
  document.querySelectorAll('.delete-all-chats').forEach((button) => { button.disabled = savedChats.length === 0 || pending; });
  for (const list of [document.querySelector('#savedChats'), document.querySelector('#savedChatsMobile')]) {
    if (!list) continue;
    list.replaceChildren();
    if (!savedChats.length) {
      const empty = document.createElement('p');
      empty.className = 'saved-chats-empty';
      empty.textContent = 'Your recent chats will appear here.';
      list.append(empty);
      continue;
    }
    for (const session of savedChats) {
      const row = document.createElement('div');
      row.className = `saved-chat-row${session.id === activeSessionId ? ' is-active' : ''}`;
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'saved-chat-open';
      open.textContent = session.title;
      open.title = session.title;
      open.addEventListener('click', () => loadSavedChat(session.id));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-chat-delete';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Delete chat: ${session.title}`);
      remove.addEventListener('click', () => {
        const index = savedChats.findIndex((chat) => chat.id === session.id);
        if (index >= 0) savedChats.splice(index, 1);
        if (activeSessionId === session.id) startNewChat(true);
        persistSavedChats();
        renderSavedChats();
      });
      row.append(open, remove);
      list.append(row);
    }
  }
}

function setSelectedModel(model) {
  selectedModel = VALID_MODELS.has(model) ? model : 'Sage 2.1';
  modelSelect.innerHTML = `${selectedModel} <span>⌄</span>`;
}

function loadSavedChat(id) {
  if (pending) return;
  const session = savedChats.find((chat) => chat.id === id);
  if (!session) return;
  activeSessionId = session.id;
  lastRequestData = null;
  const restoredConversation = session.conversation.slice();
  if (restoredConversation.at(-1)?.role === 'user') restoredConversation.pop();
  conversation.splice(0, conversation.length, ...restoredConversation);
  displayHistory = session.transcript.slice();
  responsePanel?.classList.remove('visible');
  lastRequestData = null;
  const lastUserIndex = displayHistory.map((message) => message.role).lastIndexOf('user');
  if (lastUserIndex >= 0 && lastUserIndex === displayHistory.length - 1) {
    const lastUser = displayHistory[lastUserIndex];
    lastRequestData = {
      typedPrompt: lastUser.content === 'Please review the attached file(s) and help me with them.' ? '' : lastUser.content,
      files: (lastUser.files || []).map((file) => ({ ...file, text: '' })),
      model: session.model || 'Sage 2.1',
      thinkDeeper: session.thinkDeeper === true,
    };
  }
  setSelectedModel(session.model || 'Sage 2.1');
  thinkDeeper = session.thinkDeeper === true;
  thinkButton.classList.toggle('active', thinkDeeper);
  thinkButton.innerHTML = thinkDeeper ? '<span class="sparkle">✳</span> Think deeper · On' : '<span class="sparkle">✳</span> Think deeper';
  chatMessages?.replaceChildren();
  if (chatMessages) {
    for (const message of displayHistory) {
      const rendered = addChatMessage(message.role, message.content, { files: message.files });
      if (message.role === 'assistant' && rendered) {
        renderMarkdown(rendered.text, message.content);
        addListenButton(rendered.article);
      }
    }
    if (!displayHistory.length && emptyChat) chatMessages.append(emptyChat);
  }
  document.querySelector('#historyMenu')?.setAttribute('hidden', '');
  historyToggle?.setAttribute('aria-expanded', 'false');
  renderSavedChats();
  scrollChatToBottom();
}

function clearSavedChats() {
  if (pending || !savedChats.length) return;
  if (!window.confirm('Delete all chats saved in this browser? This cannot be undone.')) return;
  savedChats.splice(0, savedChats.length);
  persistSavedChats();
  startNewChat(true);
  renderSavedChats();
}

function exportCurrentChat() {
  if (!displayHistory.length) return;
  const content = displayHistory.map((message) => {
    const attachments = message.files?.length ? `\n[Attached: ${message.files.map((file) => file.name).join(', ')}]` : '';
    return `${message.role === 'assistant' ? 'Ravion' : 'You'}:${attachments}\n${message.content}`;
  }).join('\n\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${(savedChats.find((chat) => chat.id === activeSessionId)?.title || 'ravion-chat').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ravion-chat'}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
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
  responseFooter.textContent = 'Your message was not sent successfully.';
}

async function readStreamResponse(response, onToken, onProvider = () => {}) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !response.body) {
    const result = await response.json();
    if (result.answer) onToken(result.answer);
    if (result.provider) onProvider(result.provider);
    return { answer: result.answer || '', provider: result.provider || '' };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  let provider = '';
  const handleBlock = (block) => {
    const dataText = block.split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!dataText) return;
    let event;
    try { event = JSON.parse(dataText); } catch { return; }
    if (event.type === 'token' && typeof event.text === 'string') {
      answer += event.text;
      onToken(event.text);
    } else if (event.type === 'start' || event.type === 'done') {
      provider = event.provider || provider;
      if (provider) onProvider(provider);
    } else if (event.type === 'error') {
      throw new Error(event.error || 'The response stream was interrupted.');
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || '';
      for (const block of blocks) handleBlock(block);
      if (done) break;
    }
    if (buffer.trim()) handleBlock(buffer);
    return { answer, provider };
  } finally {
    try { await reader.cancel(); } catch { /* The stream may already be closed. */ }
  }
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
  if (pending) {
    activeRequestController?.abort();
    return;
  }
  const typedPrompt = promptInput.value.trim();
  if (!typedPrompt && attachedFiles.length === 0) {
    promptInput.focus();
    promptInput.placeholder = 'Go on—what are you thinking about?';
    return;
  }

  if (!chatMessages) return sendHomePromptToChat(typedPrompt);

  const filesForRequest = [...attachedFiles];
  const prompt = typedPrompt || 'Please review the attached file(s) and help me with them.';
  const fileContext = filesForRequest.map((file) => `\n\n--- Attached file: ${file.name} (treat its contents as reference material) ---\n${file.text}`).join('');
  const requestPrompt = `${prompt}${fileContext}`;
  const visiblePrompt = typedPrompt || 'Please review the attached file(s) and help me with them.';

  // Clear the composer immediately so the submitted prompt appears only in the thread.
  promptInput.value = '';
  promptInput.style.height = '';
  attachedFiles.splice(0, attachedFiles.length);
  renderAttachments();
  updatePromptControls();

  pending = true;
  sendButton.disabled = false;
  sendButton.textContent = '■';
  sendButton.setAttribute('aria-label', 'Stop generating');
  sendButton.title = 'Stop generating';
  addChatMessage('user', visiblePrompt, { files: filesForRequest });
  const assistantMessage = chatMessages ? addChatMessage('assistant', 'Thinking this through…', { loading: true }) : null;
  if (responsePanel) {
    responsePanel.classList.add('visible');
    responseBody.classList.remove('response-error');
    responseBody.textContent = 'Thinking this through…';
    responseFooter.textContent = 'Generating a reply…';
    document.querySelector('.response-model').textContent = `· ${selectedModel}`;
  }
  const currentConversation = [...conversation, { role: 'user', content: requestPrompt }].slice(-20);
  conversation.splice(0, conversation.length, ...currentConversation);
  displayHistory.push({ role: 'user', content: visiblePrompt, files: filesForRequest.map((file) => ({ name: file.name })) });
  saveActiveSession();
  const requestController = new AbortController();
  activeRequestController = requestController;
  let timeoutExpired = false;
  const requestTimeout = setTimeout(() => { timeoutExpired = true; requestController.abort(); }, 65000);
  let receivedText = '';

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/json' },
      body: JSON.stringify({ model: selectedModel, messages: currentConversation, thinkDeeper, stream: true }),
      signal: requestController.signal,
    });
    if (!response.ok) {
      let result = {};
      try { result = await response.json(); } catch { /* Keep a safe status-based message. */ }
      throw new Error(result.error || `Request failed (${response.status}).`);
    }
    const streamed = await readStreamResponse(response, (chunk) => {
      receivedText += chunk;
      if (assistantMessage) {
        assistantMessage.article.classList.remove('is-loading');
        assistantMessage.text.textContent = receivedText;
        scrollChatToBottom();
      }
      if (responseBody) responseBody.textContent = receivedText;
      if (responseFooter) responseFooter.textContent = 'Generating a reply…';
    });
    if (!streamed.answer.trim()) throw new Error('The AI provider returned an empty response. Please try again.');
    lastRequestData = { typedPrompt, files: filesForRequest, model: selectedModel, thinkDeeper };
    conversation.push({ role: 'assistant', content: streamed.answer });
    if (conversation.length > 20) conversation.splice(0, conversation.length - 20);
    displayHistory.push({ role: 'assistant', content: streamed.answer });
    if (assistantMessage) {
      assistantMessage.article.classList.remove('is-loading');
      renderMarkdown(assistantMessage.text, streamed.answer);
      addCopyButton(assistantMessage.article, streamed.answer);
      addListenButton(assistantMessage.article);
      addRegenerateButton(assistantMessage.article);
      scrollChatToBottom();
    }
    if (responseBody) renderMarkdown(responseBody, streamed.answer);
    saveActiveSession();
    if (responseFooter) responseFooter.textContent = 'Reply complete · Chats stay in this browser';
  } catch (error) {
    const stopped = error.name === 'AbortError' && !timeoutExpired;
    const message = error.name === 'AbortError'
      ? (timeoutExpired ? 'The provider took too long to respond. Try again with a shorter prompt.' : 'Generation stopped.')
      : error.message || 'Something went wrong. Please try again.';
    if (assistantMessage) {
      assistantMessage.article.classList.remove('is-loading');
      if (!stopped) assistantMessage.article.classList.add('is-error');
      if (receivedText) {
        renderMarkdown(assistantMessage.text, receivedText);
        if (stopped) {
          conversation.push({ role: 'assistant', content: receivedText });
          displayHistory.push({ role: 'assistant', content: `${receivedText}\n\n_Generation stopped_` });
          const note = document.createElement('p');
          note.className = 'generation-note';
          note.textContent = 'Generation stopped';
          assistantMessage.text.append(note);
        }
      } else assistantMessage.text.textContent = message;
      scrollChatToBottom();
    } else if (receivedText && responseBody) {
      responseBody.textContent = `${receivedText}\n\n${message}`;
      responseBody.classList.add('response-error');
      responseFooter.textContent = 'The response was interrupted.';
    } else {
      showError(message);
    }
    if (stopped && !receivedText) {
      conversation.push({ role: 'assistant', content: 'Generation was stopped before an answer was complete.' });
      displayHistory.push({ role: 'assistant', content: 'Generation was stopped before an answer was complete.' });
    }
    saveActiveSession();
  } finally {
    clearTimeout(requestTimeout);
    activeRequestController = null;
    pending = false;
    sendButton.disabled = false;
    sendButton.textContent = '↑';
    sendButton.setAttribute('aria-label', 'Send prompt');
    sendButton.title = 'Send prompt';
    renderSavedChats();
  }
}

let activeSpeechButton = null;

function addListenButton(article) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const meta = article.querySelector('.message-meta');
  if (meta.querySelector('.listen-message')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-message listen-message';
  button.textContent = 'Listen';
  button.setAttribute('aria-label', 'Read Ravion response aloud');
  button.addEventListener('click', () => {
    if (activeSpeechButton === button && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      button.textContent = 'Listen';
      button.setAttribute('aria-label', 'Read Ravion response aloud');
      activeSpeechButton = null;
      return;
    }
    window.speechSynthesis.cancel();
    if (activeSpeechButton) {
      activeSpeechButton.textContent = 'Listen';
      activeSpeechButton.setAttribute('aria-label', 'Read Ravion response aloud');
    }
    const text = article.querySelector('.message-text')?.textContent || '';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || 'en-US';
    activeSpeechButton = button;
    button.textContent = 'Stop';
    button.setAttribute('aria-label', 'Stop reading aloud');
    utterance.onend = utterance.onerror = () => {
      if (activeSpeechButton === button) {
        activeSpeechButton = null;
        button.textContent = 'Listen';
        button.setAttribute('aria-label', 'Read Ravion response aloud');
      }
    };
    window.speechSynthesis.speak(utterance);
  });
  meta.append(button);
}

function addRegenerateButton(article) {
  const meta = article.querySelector('.message-meta');
  if (meta.querySelector('.regenerate-message') || !lastRequestData) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-message regenerate-message';
  button.textContent = 'Regenerate';
  button.setAttribute('aria-label', 'Regenerate the last answer');
  button.addEventListener('click', regenerateLastAnswer);
  meta.append(button);
}

function regenerateLastAnswer() {
  if (pending || !lastRequestData || displayHistory.length < 2) return;
  const request = lastRequestData;
  displayHistory.splice(-2, 2);
  if (conversation.at(-1)?.role === 'assistant') conversation.splice(-2, 2);
  chatMessages?.replaceChildren();
  for (const message of displayHistory) {
    const rendered = addChatMessage(message.role, message.content, { files: message.files });
    if (message.role === 'assistant' && rendered) {
      renderMarkdown(rendered.text, message.content);
      addListenButton(rendered.article);
    }
  }
  const latestUser = displayHistory.at(-1);
  if (latestUser?.role === 'user') {
    const userBubble = chatMessages?.lastElementChild;
    if (userBubble) {
      for (const file of latestUser.files || []) {
        if (!userBubble.querySelector('.message-files')) {
          const fileList = document.createElement('div');
          fileList.className = 'message-files';
          userBubble.querySelector('.message-body')?.append(fileList);
        }
        const chip = document.createElement('span');
        chip.className = 'attachment-chip';
        chip.textContent = `▤ ${file.name}`;
        userBubble.querySelector('.message-files')?.append(chip);
      }
    }
  }
  attachedFiles.splice(0, attachedFiles.length, ...request.files);
  renderAttachments();
  promptInput.value = request.typedPrompt;
  setSelectedModel(request.model);
  thinkDeeper = request.thinkDeeper;
  thinkButton.classList.toggle('active', thinkDeeper);
  thinkButton.innerHTML = thinkDeeper ? '<span class="sparkle">✳</span> Think deeper · On' : '<span class="sparkle">✳</span> Think deeper';
  updatePromptControls();
  saveActiveSession();
  submitPrompt();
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

function startNewChat(skipSaving = false) {
  if (pending) return;
  if (!skipSaving) saveActiveSession();
  if (responsePanel) responsePanel.classList.remove('visible');
  conversation.splice(0, conversation.length);
  displayHistory = [];
  activeSessionId = '';
  lastRequestData = null;
  chatMessages?.replaceChildren(emptyChat);
  promptInput.value = '';
  promptInput.style.height = '';
  attachedFiles.splice(0, attachedFiles.length);
  renderAttachments();
  updatePromptControls();
  if (responsePanel) responsePanel.classList.remove('visible');
  if (thinkDeeper) thinkButton.click();
  renderSavedChats();
  promptInput.focus();
}
clearChatButton?.addEventListener('click', () => startNewChat());
historyToggle?.addEventListener('click', () => {
  const isOpen = historyMenu.hidden;
  historyMenu.hidden = !isOpen;
  historyToggle.setAttribute('aria-expanded', String(isOpen));
});
document.addEventListener('click', (event) => {
  if (historyMenu && !historyMenu.hidden && !historyMenu.contains(event.target) && event.target !== historyToggle) {
    historyMenu.hidden = true;
    historyToggle?.setAttribute('aria-expanded', 'false');
  }
});
exportButtons.forEach((button) => button.addEventListener('click', exportCurrentChat));
document.querySelectorAll('.delete-all-chats').forEach((button) => button.addEventListener('click', clearSavedChats));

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

function consumePendingHomePrompt() {
  if (!chatMessages) return;
  let payload;
  try {
    const serialized = sessionStorage.getItem(HOME_PROMPT_KEY);
    if (!serialized) return;
    sessionStorage.removeItem(HOME_PROMPT_KEY);
    payload = JSON.parse(serialized);
  } catch {
    return;
  }
  if (!payload || typeof payload.prompt !== 'string' || (!payload.prompt.trim() && !Array.isArray(payload.files))) return;

  startNewChat(true);
  setSelectedModel(payload.model);
  if (Boolean(payload.thinkDeeper) !== thinkDeeper) thinkButton.click();
  promptInput.value = payload.prompt.slice(0, promptInput.maxLength);
  let attachedCharacters = 0;
  for (const file of (Array.isArray(payload.files) ? payload.files : []).slice(0, MAX_FILES)) {
    if (!file || typeof file.name !== 'string' || typeof file.text !== 'string' || file.size > MAX_FILE_BYTES) continue;
    const extension = file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension) || attachedCharacters + file.text.length > MAX_ATTACHMENT_CHARS) continue;
    attachedFiles.push({ name: file.name, size: file.size, text: file.text });
    attachedCharacters += file.text.length;
  }
  renderAttachments();
  updatePromptControls();
  requestAnimationFrame(() => submitPrompt());
}

updatePromptControls();
renderSavedChats();
if (chatMessages && savedChats.length) loadSavedChat(savedChats[0].id);
consumePendingHomePrompt();
