# Together

A multiplayer family gaming platform inspired by Kahoot. One person hosts a private room; everyone else joins with a short code and a nickname.

This repository currently contains the **frontend foundation only**. Create/join flows use local mock data. There is no AWS Lambda, DynamoDB, or authentication yet.

## Stack

- React 19 + Vite
- JavaScript
- React Router DOM
- CSS
- Lucide React

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Routes to try

| Path | What you should see |
| --- | --- |
| `/` | Landing page |
| `/create` | Host form → demo lobby |
| `/join` | Join form → demo lobby |
| `/lobby` | Mock players, game picker (host only) |
| `/play/:gameId` | Placeholder for a selected game |
| `/not-a-page` | Branded 404 |

## Environment

Copy `.env.example` to `.env` when a backend exists:

```
VITE_API_BASE_URL=
```

`src/services/api.js` is ready but unused.

## Project notes

See `PROJECT_PROGRESS.md` for architecture, mock behaviour, and handoff notes for the next agent.
