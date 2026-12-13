'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('browser chat calls the server route instead of generating canned replies', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(script, /fetch\('\/api\/chat'/);
  assert.match(script, /stream: true/);
  assert.match(script, /readStreamResponse/);
  assert.doesNotMatch(script, /makePreviewReply/);
});

test('Vercel serverless function and local server share the same chat handler', () => {
  const api = fs.readFileSync(path.join(__dirname, '..', 'api', 'chat.js'), 'utf8');
  const local = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(api, /module\.exports = handler/);
  assert.match(local, /require\('\.\/api\/chat'\)/);
});

test('theme toggle supports saved preference and accessible mode labels', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const theme = fs.readFileSync(path.join(__dirname, '..', 'theme.css'), 'utf8');
  assert.match(html, /id="themeToggle"/);
  assert.match(html, /localStorage\.getItem\('ravion-theme'\)/);
  assert.match(script, /localStorage\.setItem\('ravion-theme'/);
  assert.match(script, /Switch to \$\{isDark \? 'light' : 'dark'\} mode/);
  assert.match(theme, /html\[data-theme="dark"\]/);
  assert.match(html, /href="\/concept\.css"/);
  assert.match(html, /class="hero-content-shell"/);
});

test('mobile landing page keeps the prompt visible and collapses long marketing sections', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'concept.css'), 'utf8');
  assert.match(page, /class="mobile-about section-wrap"/);
  assert.match(css, /Keep the mobile landing page focused/);
  assert.match(css, /\.models-section, \.manifesto, \.features, \.quote-band, \.pricing, \.final-cta \{ display: none !important/);
});

test('chat provides local history, export, stop generation, and safe markdown rendering', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(page, /id="savedChats"/);
  assert.match(page, /id="historyToggle"/);
  assert.match(page, /id="exportChat"/);
  assert.match(page, /id="voiceInput"/);
  assert.match(script, /ravion-local-chats-v1/);
  assert.match(script, /function addListenButton/);
  assert.match(script, /SpeechRecognition/);
  assert.match(script, /function saveActiveSession/);
  assert.match(script, /function exportCurrentChat/);
  assert.match(script, /activeRequestController\?\.abort\(\)/);
  assert.match(script, /function renderMarkdown/);
  assert.doesNotMatch(script, /\.innerHTML = streamed\.answer/);
});

test('homepage submissions route into chat and show only online or offline status', () => {
  const home = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const chat = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const api = fs.readFileSync(path.join(__dirname, '..', 'api', 'chat.js'), 'utf8');
  assert.match(home, /Write a prompt/);
  assert.doesNotMatch(home, /Start for free|Get started for free/);
  assert.match(script, /sessionStorage\.setItem\(HOME_PROMPT_KEY/);
  assert.match(script, /window\.location\.assign\('\/chat'\)/);
  assert.match(script, /consumePendingHomePrompt\(\)/);
  assert.match(script, /promptInput\.value = ''/);
  assert.match(script, /online \? 'Online' : 'Offline'/);
  assert.doesNotMatch(script, /AI connected ·|Connected to \$\{provider\}/);
  assert.doesNotMatch(chat, /Ravion is ready|Gemini connected/i);
  assert.match(api, /return sendJson\(res, 200, \{ configured: online, online \}\)/);
  assert.match(api, /retryable = \[401, 403, 404, 408, 425, 429\]/);
  assert.match(api, /'anthropic', 'groq'/);
  assert.match(api, /api\.anthropic\.com\/v1\/messages/);
  assert.match(api, /api\.groq\.com\/openai\/v1\/chat\/completions/);
});

test('homepage and chat load the shared refreshed design system', () => {
  const home = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const chat = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
  const design = fs.readFileSync(path.join(__dirname, '..', 'redesign.css'), 'utf8');
  assert.match(home, /href="\/redesign\.css"/);
  assert.match(chat, /href="\/redesign\.css"/);
  assert.match(design, /Editorial sections below the hero/);
  assert.match(design, /Conversation workspace/);
  assert.match(design, /prefers-reduced-motion/);
  assert.match(design, /html\[data-theme="dark"\]/);
});

test('dedicated chat page exposes responsive composer and supported file inputs', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'chat.html'), 'utf8');
  const config = fs.readFileSync(path.join(__dirname, '..', 'vite.config.mjs'), 'utf8');
  const vercel = fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'chat.css'), 'utf8');
  assert.match(page, /id="chatMessages"/);
  assert.match(page, /id="fileInput"/);
  assert.match(page, /\.txt,.md,.csv,.json,.yaml,.yml,.log/);
  assert.match(config, /chat\.html/);
  assert.match(vercel, /"source": "\/chat"/);
  assert.match(css, /@media \(max-width: 680px\)/);
});
