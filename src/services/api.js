const API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim()
const PHASES = new Set(['LOBBY', 'SUBMIT', 'VOTE', 'REVEAL'])
/** Extra attempts when the backend reports a concurrent write (409 CONFLICT_RETRY). */
const CONFLICT_RETRIES = 2

/** Difference between the server clock and this device's clock, from each response's serverTime. */
let clockOffsetMs = 0

/** Current time on the server's clock, so timers agree even if this device's clock is off. */
export function serverNow() {
  return Date.now() + clockOffsetMs
}

function requireRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`The API returned an invalid ${label}.`)
  }
  return value
}

/** Copy a { key: string } map, keeping only string values. */
function stringMap(value) {
  const result = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') result[key] = entry
  }
  return result
}

/**
 * Validate the room the backend sends and keep only the fields the UI uses.
 * The backend already hides authors and other players' guesses before REVEAL;
 * this repeats that filtering as a second layer.
 */
function sanitizeRoom(value) {
  const room = requireRecord(value, 'room')
  if (
    typeof room.roomCode !== 'string' ||
    !PHASES.has(room.phase) ||
    !Array.isArray(room.players)
  ) {
    throw new Error('The API returned a room with an invalid structure.')
  }

  const isReveal = room.phase === 'REVEAL'
  const showConfessions = room.phase === 'VOTE' || isReveal

  const safeRoom = {
    roomCode: room.roomCode,
    gameType: typeof room.gameType === 'string' ? room.gameType : 'GUESS_WHO',
    hostId: typeof room.hostId === 'string' ? room.hostId : null,
    hostName: typeof room.hostName === 'string' ? room.hostName : '',
    phase: room.phase,
    round: typeof room.round === 'number' ? room.round : 1,
    voteEndsAt: typeof room.voteEndsAt === 'number' ? room.voteEndsAt : null,
    revision: typeof room.revision === 'number' ? room.revision : 0,
    players: room.players.map((player) => {
      if (!player || typeof player.playerId !== 'string' || typeof player.name !== 'string') {
        throw new Error('The API returned a player with an invalid structure.')
      }
      return {
        playerId: player.playerId,
        name: player.name,
        score: typeof player.score === 'number' ? player.score : 0,
      }
    }),
    confessionCount: typeof room.confessionsCount === 'number' ? room.confessionsCount : 0,
    myConfessionSubmitted: room.myConfessionSubmitted === true,
    myGuesses: stringMap(room.myGuesses),
    confessions: [],
    guesses: null,
  }

  if (showConfessions && Array.isArray(room.confessions)) {
    safeRoom.confessions = room.confessions
      .filter((c) => c && typeof c.id === 'string' && typeof c.text === 'string')
      .map((c) => ({
        id: c.id,
        text: c.text,
        isMine: c.isMine === true,
        ...(isReveal ? { authorId: c.authorId ?? null, author: c.author ?? '' } : {}),
      }))
  }

  if (isReveal) {
    safeRoom.guesses = {}
    const guesses = room.guesses && typeof room.guesses === 'object' ? room.guesses : {}
    for (const [voterId, voterGuesses] of Object.entries(guesses)) {
      safeRoom.guesses[voterId] = stringMap(voterGuesses)
    }
  }

  return safeRoom
}

/** Errors carry the HTTP status and the backend's error code (e.g. UNAUTHORIZED, NAME_TAKEN). */
function apiError(message, status, data) {
  const error = new Error(message)
  error.status = status
  error.code = data && typeof data.code === 'string' ? data.code : null
  error.retryable = Boolean(data && data.retryable === true)
  return error
}

async function postOnce(action, fields, signal) {
  if (!API_URL) {
    throw new Error('API is not configured. Set VITE_API_BASE_URL to the API Gateway URL.')
  }

  let response
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }),
      signal,
    })
  } catch (error) {
    // A cancelled request (e.g. polling stopped) is not a network failure.
    if (error?.name === 'AbortError') {
      throw error
    }
    throw new Error('Could not reach the game API. Check your network connection.', {
      cause: error,
    })
  }

  let data
  try {
    data = await response.json()
  } catch {
    if (!response.ok) {
      throw apiError(`The game API request failed (HTTP ${response.status}).`, response.status)
    }
    throw new Error('The game API returned an invalid JSON response.')
  }

  if (data && typeof data.serverTime === 'number') {
    clockOffsetMs = data.serverTime - Date.now()
  }

  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `The game API request failed (HTTP ${response.status}).`
    throw apiError(message, response.status, data)
  }

  return requireRecord(data, 'response')
}

async function postAction(action, fields, { signal } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await postOnce(action, fields, signal)
    } catch (error) {
      // Two players wrote at the same moment: wait briefly and try again.
      if (!error.retryable || attempt >= CONFLICT_RETRIES) throw error
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)))
    }
  }
}

async function postRoomAction(action, fields, options) {
  const data = await postAction(action, fields, options)
  return { room: sanitizeRoom(data.room) }
}

function requireIdentity(data) {
  if (typeof data.playerId !== 'string' || typeof data.playerToken !== 'string') {
    throw new Error('The game API did not return a player identity.')
  }
  return { playerId: data.playerId, playerToken: data.playerToken }
}

export async function createRoom(hostName, gameType = 'GUESS_WHO') {
  const data = await postAction('createRoom', { hostName, gameType })
  if (typeof data.roomCode !== 'string') {
    throw new Error('The game API did not return a room code.')
  }
  return { roomCode: data.roomCode, ...requireIdentity(data), room: sanitizeRoom(data.room) }
}

export async function joinRoom(roomCode, playerName) {
  const data = await postAction('joinRoom', { roomCode, playerName })
  return { ...requireIdentity(data), room: sanitizeRoom(data.room) }
}

/** `options.signal` (optional) lets the caller cancel an in-flight request. */
export function getRoom(roomCode, playerToken, options) {
  return postRoomAction('getRoom', { roomCode, playerToken }, options)
}

export function startGame(roomCode, playerToken) {
  return postRoomAction('startGame', { roomCode, playerToken })
}

export function submitConfession(roomCode, playerToken, text) {
  return postRoomAction('submitConfession', { roomCode, playerToken, text })
}

export function startVoting(roomCode, playerToken) {
  return postRoomAction('startVoting', { roomCode, playerToken })
}

/** `guesses` maps confessionId → guessed playerId. */
export function submitGuesses(roomCode, playerToken, guesses) {
  return postRoomAction('submitGuesses', { roomCode, playerToken, guesses })
}

export function revealAndScore(roomCode, playerToken) {
  return postRoomAction('revealAndScore', { roomCode, playerToken })
}

export function resetRoom(roomCode, playerToken, gameType) {
  return postRoomAction('resetRoom', { roomCode, playerToken, gameType })
}
