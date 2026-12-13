'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Load a local .env file without a dependency; platform environment always wins.
const localEnvPath = path.join(__dirname, '.env');
if (fs.existsSync(localEnvPath)) {
  for (const rawLine of fs.readFileSync(localEnvPath, 'utf8').split(String.fromCharCode(10))) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || Object.hasOwn(process.env, key)) continue;
    let value = line.slice(separator + 1).trim();
    if ((value.charCodeAt(0) === 34 && value.charCodeAt(value.length - 1) === 34) || (value.charCodeAt(0) === 39 && value.charCodeAt(value.length - 1) === 39)) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

const chatHandler = require('./api/chat');

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};
const requestCounts = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const record = requestCounts.get(ip);
  if (!record || now - record.startedAt > 60_000) {
    requestCounts.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  record.count += 1;
  return record.count > 20;
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  if (requestUrl.pathname === '/api/chat') {
    if (req.method === 'POST' && rateLimited(req.socket.remoteAddress || 'unknown')) {
      res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a minute and try again.' }));
      return;
    }
    if (req.method === 'POST') {
      try {
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 2 * 1024 * 1024) {
            res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Request is too large.' }));
            return;
          }
        }
        req.body = JSON.parse(raw || '{}');
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Request body must be valid JSON.' }));
        return;
      }
    }
    await chatHandler(req, res);
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/chat') pathname = '/chat.html';
  const filePath = path.resolve(root, `.${pathname}`);
  if (!filePath.startsWith(`${root}${path.sep}`) || pathname.split('/').some((part) => part.startsWith('.'))) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Ravion running on http://0.0.0.0:${port}`);
});
