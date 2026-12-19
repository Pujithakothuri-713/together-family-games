# Together

A multiplayer family gaming platform inspired by Kahoot. One person hosts a private room; everyone else joins with a short code and a nickname.

Together is a React frontend for a family multiplayer gaming platform. Room creation, joining, room retrieval, and the Guess Who Did It? round use the deployed AWS Lambda API. Other games remain informational previews.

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

## Backend configuration

Copy `.env.example` to `.env` and set the Lambda Function URL:

```
VITE_API_BASE_URL=https://jl4j2dkp7z6qbwbufngowiyuuid0wipoz.lambda-url.ap-south-1.on.aws/
```

The frontend sends JSON `POST` requests for `createRoom`, `getRoom`, `joinRoom`, `startGame`, `submitConfession`, `startVoting`, `submitGuesses`, and `revealAndScore`. The backend currently supports the Guess Who Did It? game only. Room state is refreshed on demand; real-time synchronization is not implemented.

The backend returns confession authors and guesses before the reveal phase. The frontend removes those fields from its application state until `REVEAL`, but this is not a security boundary: the backend must filter private data in its responses. Host controls are also client-side only; the backend currently has no authentication or host authorization.

## Project notes

See `PROJECT_PROGRESS.md` for architecture, API contract, testing status, known limitations, and next steps.
