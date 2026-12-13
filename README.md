# Ravion

A responsive AI landing page with a server-side chat endpoint. The site uses vanilla HTML, CSS, and JavaScript; the API runs locally on Node.js and as a Vercel Serverless Function.

## AI providers

Ravion prefers Gemini when `GEMINI_API` or `GEMINI_API_KEY` is set. Otherwise it uses OpenAI via `OPENAI_API_KEY`, `AI_API_KEY`, or `GPT_API`. This lets the current Vercel setup use its Gemini key instead of repeatedly calling an OpenAI project with an exhausted credit balance. The Gemini route uses the Google `generateContent` API and defaults to `gemini-3.8-flash`.

For local development:

```sh
cp .env.example .env
# Add a Gemini or OpenAI server-side API key to .env
npm run dev
```

Open `http://localhost:4173`. Run `npm run build` for the production bundle. The browser calls `/api/chat`; provider keys remain on the server. Ravion does not persist chat history; the current conversation is held in the browser and forwarded to the selected provider. Review your provider’s data and free-tier limits before sending sensitive content.

### Environment options

- `GEMINI_API` or `GEMINI_API_KEY` — Gemini key; preferred when present.
- `RAVION_GEMINI_MODEL` — optional Gemini model override (default `gemini-3.8-flash`).
- `RAVION_AI_PROVIDER` — optionally force `gemini` or `openai`; otherwise Gemini is preferred when configured.
- `OPENAI_API_KEY`, `AI_API_KEY`, or `GPT_API` — OpenAI key fallback.
- `AI_BASE_URL` — optional OpenAI-compatible API root; defaults to `https://api.openai.com/v1`.
- `OPENAI_MODEL` or `RAVION_MODEL_SAGE`, `RAVION_MODEL_SPARK`, `RAVION_MODEL_ATLAS` — optional OpenAI model IDs.
- `PORT` — optional local server port (defaults to `4173`).

Sage, Spark, and Atlas are behavior presets; the provider model can be configured separately. `Think deeper` requests a more considered answer without exposing private chain-of-thought. The dedicated `/chat` page supports up to three UTF-8 text attachments per message (`.txt`, `.md`, `.csv`, `.json`, `.yaml`, `.yml`, `.log`), up to 2 MB per file and 8,000 extracted characters total. Attachment text is sent to the configured AI provider with the prompt; Ravion does not store uploaded files or chat history. The endpoint applies request validation and a basic per-IP rate limit.

## Vercel

Set `GEMINI_API` in Vercel’s shared or project environment variables for Development, Preview, and Production, then redeploy. The current project already has a shared `GEMINI_API` variable attached. The `/api/chat` serverless function is in `api/chat.js`.

## Checks

```sh
npm run build
npm test
```
