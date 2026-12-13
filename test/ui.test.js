'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('browser chat calls the server route instead of generating canned replies', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(script, /fetch\('\/api\/chat'/);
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
