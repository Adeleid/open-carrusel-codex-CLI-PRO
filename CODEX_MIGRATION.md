# Open Carrusel switched from Claude CLI to OpenAI Codex CLI

This copy keeps the Open Carrusel app structure and UI intact, and only changes the local AI subprocess layer:

- `/api/chat` now spawns `codex exec` instead of `claude`.
- CLI detection now uses `src/lib/codex-path.ts`.
- `/api/chat/check` now checks Codex CLI.

## Required once

```bash
npm i -g @openai/codex
codex login
```

## Run

```bash
npm run setup
npm run dev
```

Open `http://localhost:3000`.

## Optional config

Copy `.env.local.example.codex` to `.env.local` if you need custom path/model settings.
