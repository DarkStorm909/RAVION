# Ravion

A responsive AI landing page with a server-side chat endpoint. The site uses vanilla HTML, CSS, and JavaScript; the API runs locally on Node.js and as a Vercel Serverless Function.

## AI providers

Ravion can use Gemini, OpenAI, Anthropic, and Groq. It tries Gemini first by default, then automatically falls back through every other configured provider when one is busy, rate-limited, unavailable, or returns a server error. Set `RAVION_AI_PROVIDER` to choose another first provider. If only one provider key is configured, Ravion uses that provider. Each provider has its own model setting and safe default.

For local development:

```sh
cp .env.example .env
# Add a Gemini or OpenAI server-side API key to .env
npm run dev
```

Open `http://localhost:4173`. Run `npm run build` for the production bundle. The homepage prompt opens the dedicated chat and automatically sends your message there. The browser calls `/api/chat`; provider keys remain on the server. Chat sessions are saved locally in this browser (including prompt context for attached text files), never to Ravion's server. Use the History menu to reopen or delete chats, Clear all to erase local history, or Export to download a plain-text transcript. Review your provider’s data and free-tier limits before sending sensitive content.

### Environment options

- `GEMINI_API` or `GEMINI_API_KEY` — Gemini credential; `RAVION_GEMINI_MODEL` optionally overrides its model (default `gemini-3.8-flash`).
- `OPENAI_API_KEY`, `AI_API_KEY`, or `GPT_API` — OpenAI credential; `OPENAI_MODEL` or `RAVION_MODEL_SAGE`, `RAVION_MODEL_SPARK`, and `RAVION_MODEL_ATLAS` optionally override models.
- `ANTHROPIC_API_KEY` — Anthropic credential; `ANTHROPIC_MODEL` optionally overrides the default `claude-haiku-5-5`.
- `GROQ_API_KEY` — Groq credential; `GROQ_MODEL` optionally overrides the default `openai/gpt-oss-20b`.
- `RAVION_AI_PROVIDER` — optional preferred first provider: `gemini`, `openai`, `anthropic`, or `groq`. Other configured providers are tried as fallbacks.
- `AI_BASE_URL` — optional OpenAI-compatible API root; defaults to `https://api.openai.com/v1`.
- `PORT` — optional local server port (defaults to `4173`).

Sage, Spark, and Atlas are behavior presets; the provider model can be configured separately. `Think deeper` requests a more considered answer without exposing private chain-of-thought. Chat streams responses and supports follow-up context, stop generation, regenerate, safe Markdown rendering, copy/export, optional browser speech recognition/read-aloud, and up to eight browser-local conversation sessions. Voice dictation is handled by the browser’s speech service; only the recognized text is sent to the configured AI provider. The dedicated `/chat` page supports up to three UTF-8 text attachments per message (`.txt`, `.md`, `.csv`, `.json`, `.yaml`, `.yml`, `.log`), up to 2 MB per file and 8,000 extracted characters total. Attachment text is sent to the configured AI provider with the prompt and is included in local browser history until that chat is deleted. The endpoint applies request validation and a basic per-IP rate limit. Ravion does not currently provide web browsing, image generation, or account sync.

## Vercel

Add any provider credentials you want to Vercel’s server-side environment settings: `GEMINI_API`, `OPENAI_API_KEY` (or `GPT_API`), `ANTHROPIC_API_KEY`, and/or `GROQ_API_KEY`. One key works by itself; automatic failover tries every additional provider whose key is configured. Keep all keys in Vercel Variables—never put them in browser code or send them in chat. The `/api/chat` serverless function is in `api/chat.js`.

## Checks

```sh
npm run build
npm test
```
