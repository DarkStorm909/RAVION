# Ravion

A responsive Ravion AI landing page with a real server-side chat endpoint. The site uses vanilla HTML, CSS, and JavaScript; the API is a dependency-free Node.js route that also runs as a Vercel Serverless Function.

## Connect an AI provider

The chat route uses the OpenAI Chat Completions API by default. Add an API key **only to a server-side environment variable**—never to browser code:

```sh
cp .env.example .env
# Edit .env and set OPENAI_API_KEY to your provider key
npm run dev
```

Open `http://localhost:4173`. Run `npm run build` to create the production bundle. Chat requests go from the browser to `/api/chat`, and the server sends them to the provider over HTTPS. The API key is never returned to the browser. Ravion does not persist chat history; the active conversation exists in the current browser session and is forwarded to the selected provider. Review the provider's data policy before using sensitive information.

### Environment options

- `OPENAI_API_KEY` — recommended for OpenAI; `AI_API_KEY` or `GPT_API` are also accepted as server-side aliases.
- `AI_BASE_URL` — optional OpenAI-compatible API root; defaults to `https://api.openai.com/v1`.
- `OPENAI_MODEL` — optional model ID used for all three Ravion personas.
- `RAVION_MODEL_SAGE`, `RAVION_MODEL_SPARK`, `RAVION_MODEL_ATLAS` — optional per-persona model IDs, overriding `OPENAI_MODEL`.
- `PORT` — optional local server port (defaults to `4173`).

The UI's Sage, Spark, and Atlas names are persona presets. They use the configured model IDs; set distinct per-persona IDs if your provider supports them. `Think deeper` requests a more careful answer but does not expose private chain-of-thought. File uploads are not enabled. The chat endpoint applies input limits and a basic per-IP rate limit.

## Vercel

Deploy the repository as a Vercel project, then add `OPENAI_API_KEY` in **Project Settings → Environment Variables** for the desired environments and redeploy. The `/api/chat` serverless route is included in `api/chat.js`; secrets remain on the server.

## Checks

```sh
npm test
```
