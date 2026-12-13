# Ravion

A responsive AI landing page with a server-side chat endpoint. The site uses vanilla HTML, CSS, and JavaScript; the API runs locally on Node.js and as a Vercel Serverless Function.

## AI providers

Ravion uses Gemini first when both providers are configured, and automatically retries with OpenAI when the first provider is busy, rate-limited, unavailable, or returns a server error. If only one provider key is configured, it uses that provider. The Gemini route uses Google’s `generateContent` API and defaults to `gemini-3.8-flash`.

For local development:

```sh
cp .env.example .env
# Add a Gemini or OpenAI server-side API key to .env
npm run dev
```

Open `http://localhost:4173`. Run `npm run build` for the production bundle. The homepage prompt opens the dedicated chat and automatically sends your message there. The browser calls `/api/chat`; provider keys remain on the server. Chat sessions are saved locally in this browser (including prompt context for attached text files), never to Ravion's server. Use the History menu to reopen or delete chats, Clear all to erase local history, or Export to download a plain-text transcript. Review your provider’s data and free-tier limits before sending sensitive content.

### Environment options

- `GEMINI_API` or `GEMINI_API_KEY` — Gemini key; preferred when present.
- `RAVION_GEMINI_MODEL` — optional Gemini model override (default `gemini-3.8-flash`).
- `RAVION_AI_PROVIDER` — optionally choose the preferred first provider (`gemini` or `openai`); the other configured provider remains available as an automatic backup.
- `OPENAI_API_KEY`, `AI_API_KEY`, or `GPT_API` — OpenAI key fallback.
- `AI_BASE_URL` — optional OpenAI-compatible API root; defaults to `https://api.openai.com/v1`.
- `OPENAI_MODEL` or `RAVION_MODEL_SAGE`, `RAVION_MODEL_SPARK`, `RAVION_MODEL_ATLAS` — optional OpenAI model IDs.
- `PORT` — optional local server port (defaults to `4173`).

Sage, Spark, and Atlas are behavior presets; the provider model can be configured separately. `Think deeper` requests a more considered answer without exposing private chain-of-thought. Chat streams responses and supports follow-up context, stop generation, regenerate, safe Markdown rendering, copy/export, optional browser speech recognition/read-aloud, and up to eight browser-local conversation sessions. Voice dictation is handled by the browser’s speech service; only the recognized text is sent to the configured AI provider. The dedicated `/chat` page supports up to three UTF-8 text attachments per message (`.txt`, `.md`, `.csv`, `.json`, `.yaml`, `.yml`, `.log`), up to 2 MB per file and 8,000 extracted characters total. Attachment text is sent to the configured AI provider with the prompt and is included in local browser history until that chat is deleted. The endpoint applies request validation and a basic per-IP rate limit. Ravion does not currently provide web browsing, image generation, or account sync.

## Vercel

For automatic failover, configure server-side keys for both Gemini (`GEMINI_API` or `GEMINI_API_KEY`) and OpenAI (`OPENAI_API_KEY`, `AI_API_KEY`, or `GPT_API`) in Vercel for the environments you deploy. Either key works alone, but failover requires both. Keep keys in Vercel’s shared/project environment settings; never put them in browser code. The `/api/chat` serverless function is in `api/chat.js`.

## Checks

```sh
npm run build
npm test
```
