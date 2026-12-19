# PROJECT_PROGRESS — Together

## Current frontend architecture

- React 19 + Vite, JavaScript, React Router DOM, and shared CSS in `src/styles/global.css`.
- `src/main.jsx` mounts `GameProvider` inside `BrowserRouter`; `src/context/GameContext.jsx` holds the in-memory player and room state.
- `src/App.jsx` routes `/`, `/choose`, `/create`, `/join`, `/games`, `/lobby`, and `/play/:gameId` to page components.
- Reusable UI is in `src/components/`. The four game-specific entry components use `src/games/shared/GameScreen.jsx`.
- `src/services/api.js` is the Lambda HTTP service. Room state is refreshed on demand; no polling or realtime transport is implemented.
- `src/data/mockLobby.js` and `src/utils/delay.js` remain in the repository as unused mock utilities; production context no longer imports or calls them.

## Backend URL configuration

- Environment variable: `VITE_API_BASE_URL`.
- `.env.example` contains the supplied Lambda Function URL:
  `https://jl4j2dkp7z6qbwbufngowiyuuid0wipoz.lambda-url.ap-south-1.on.aws/`
- No local `.env` file is present. `.gitignore` excludes `.env` and `.env.*` while allowing `.env.example`.
- The frontend makes JSON `POST` requests to the configured URL and reports HTTP/API errors, malformed JSON, missing configuration, and network/CORS-style fetch failures.

## API contract confirmed

The user supplied and confirmed the request/response contract and the response wrapper:

- `createRoom`: `{ action, hostName }` → `{ roomCode, room }`.
- `getRoom`: `{ action, roomCode }` → `{ room }`.
- `joinRoom`: `{ action, roomCode, playerName }` → `{ room }`.
- `startGame`: `{ action, roomCode }` → `{ room }`.
- `submitConfession`: `{ action, roomCode, playerName, text }` → `{ room }`; returned room contains the new `{ id, author, text }` confession.
- `startVoting`: `{ action, roomCode }` → `{ room }`.
- `submitGuesses`: `{ action, roomCode, playerName, guesses }` → `{ room }`.
- `revealAndScore`: `{ action, roomCode }` → `{ room }`.
- API errors use `{ error }`; documented statuses are 400 and 404.

## API actions integrated

All eight confirmed actions have service functions. Create and join forms call the backend; the lobby can retrieve current room data; Guess Who Did It? uses `startGame`, confession submission, voting, guesses, and reveal/scoring. Other games remain previews because no backend contract was supplied for them.

The API service validates the returned room structure and returns a phase-specific client projection:

- `LOBBY`: room code, host name, and player names.
- `SUBMIT`: player names and confession count only.
- `VOTE`: confession IDs and text only.
- `REVEAL`: confession authors, guesses, and scores.

The UI does not render authors or guesses before `REVEAL`. This is not a security boundary: the Lambda currently sends private fields in earlier responses, so they remain inspectable in network traffic. Backend response filtering is required to protect them. Host controls are also client-side only; the backend has no authentication or host authorization.

## Actions still pending

- No supplied backend actions remain unwired.
- Who Knows Me Better?, Who Is That?, and Imposter have no confirmed backend contracts and remain informational previews.
- Server-side protection for private fields, authenticated player identity, host authorization, and realtime room synchronization are not implemented by the supplied backend contract.

## Files modified

- `.env.example`
- `README.md`
- `PROJECT_PROGRESS.md`
- `src/context/GameContext.jsx`
- `src/games/shared/GameScreen.jsx`
- `src/pages/CreateRoom.jsx`
- `src/pages/GameSelect.jsx`
- `src/pages/JoinRoom.jsx`
- `src/pages/Lobby.jsx`
- `src/services/api.js`
- `src/styles/global.css`

## Testing results

- `npm run build`: passed.
- `git diff --check`: passed after the final changes.
- Live `getRoom` test for `ZXB8`: not performed; the request was denied. No create-room or join-room request was performed, so no DynamoDB data was changed by this session.
- Browser-origin CORS test: not performed. Teammate-provided configuration says origins `*`, methods `GET`/`POST`, header `content-type`, and OPTIONS returns 200; it has not been independently verified.
- No automated test script is defined in `package.json`.

## Known errors and limitations

- Live API connectivity, deployed response conformance, room creation/joining, and CORS have not been independently tested.
- The backend response privacy limitation and lack of identity/authorization described above remain.
- Lobby refresh is manual; participants do not automatically see updates.
- There is no local `.env`; configure one from `.env.example` or provide `VITE_API_BASE_URL` to the Vite process when running locally.

## Exact next steps

1. With permission to contact the deployed backend, test `getRoom` for `ZXB8`, then exercise create and join using a clearly identified test nickname. Creating a room and joining `ZXB8` may persist records in DynamoDB.
2. Run the same flows from the browser and verify the OPTIONS preflight/CORS behavior and loading/error presentation.
3. If any deployed response differs from the confirmed contract, adjust only after confirming the actual shape.
4. Ask the backend teammate to filter confession authors and guesses until `REVEAL`, and implement server-side player identity/host authorization.
5. Request contracts for the other three games before integrating their gameplay actions.
