const API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim()
// SUBMIT/VOTE: Guess Who Did It?  QUESTIONS/ANSWER: Who Knows Me Better?  CLUE/VOTE: Imposter
// UPLOAD/GUESS: Who Is That?
const PHASES = new Set([
  'LOBBY', 'SUBMIT', 'VOTE', 'QUESTIONS', 'ANSWER', 'CLUE', 'UPLOAD', 'GUESS', 'REVEAL',
])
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

/** Copy a { key: number } map, keeping only whole-number values (Who Knows Me Better? answers). */
function indexMap(value) {
  const result = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result
  for (const [key, entry] of Object.entries(value)) {
    if (Number.isInteger(entry)) result[key] = entry
  }
  return result
}

/** Who Knows Me Better? questions (backend field `prompt` → `text`). correctIndex only in REVEAL. */
function sanitizeQuestions(value, isReveal) {
  if (!Array.isArray(value)) return []
  return value
    .filter((q) => q && typeof q.id === 'string' && typeof q.prompt === 'string' && Array.isArray(q.options))
    .map((q) => ({
      id: q.id,
      text: q.prompt,
      options: q.options.filter((option) => typeof option === 'string'),
      ...(isReveal && Number.isInteger(q.correctIndex) ? { correctIndex: q.correctIndex } : {}),
    }))
}

/** A list of strings (e.g. player IDs). */
function stringList(value) {
  return Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : []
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
    // Who Knows Me Better?
    spotlightId: typeof room.spotlightPlayerId === 'string' ? room.spotlightPlayerId : null,
    questions: sanitizeQuestions(room.questions, isReveal),
    myAnswers: indexMap(room.myAnswers),
    answeredPlayerIds: Array.isArray(room.answeredPlayerIds)
      ? room.answeredPlayerIds.filter((id) => typeof id === 'string')
      : [],
    answers: null,
  }

  // Imposter: the backend nests these under room.imposter. Only the caller's own role/word
  // before REVEAL; the imposter's identity, the word and all votes only in REVEAL.
  const imp = room.imposter && typeof room.imposter === 'object' ? room.imposter : {}
  safeRoom.myRole = imp.myRole === 'IMPOSTER' || imp.myRole === 'CIVILIAN' ? imp.myRole : null
  safeRoom.myWord = typeof imp.myWord === 'string' ? imp.myWord : null
  safeRoom.clues = Array.isArray(imp.clues)
    ? imp.clues
        .filter((c) => c && typeof c.playerId === 'string' && typeof c.text === 'string')
        .map((c) => ({ playerId: c.playerId, name: typeof c.name === 'string' ? c.name : '', text: c.text }))
    : []
  safeRoom.submittedCluePlayerIds = stringList(imp.submittedCluePlayerIds)
  safeRoom.votedPlayerIds = stringList(imp.votedPlayerIds)
  safeRoom.myImposterVote = typeof imp.myImposterVote === 'string' ? imp.myImposterVote : null
  safeRoom.imposterId = isReveal && typeof imp.imposterId === 'string' ? imp.imposterId : null
  safeRoom.secretWord = isReveal && typeof imp.secretWord === 'string' ? imp.secretWord : null
  safeRoom.accusedPlayerId =
    isReveal && typeof imp.accusedPlayerId === 'string' ? imp.accusedPlayerId : null
  safeRoom.imposterCaught = isReveal && typeof imp.imposterCaught === 'boolean' ? imp.imposterCaught : null
  safeRoom.imposterVotes = isReveal ? stringMap(imp.imposterVotes) : {}

  // Who Is That?: answerName and everyone's guesses only in REVEAL.
  safeRoom.photos = Array.isArray(room.photos)
    ? room.photos
        .filter((photo) => photo && typeof photo.id === 'string' && typeof photo.imageUrl === 'string')
        .map((photo) => ({
          id: photo.id,
          imageUrl: photo.imageUrl,
          options: stringList(photo.options),
          answerName: isReveal && typeof photo.answerName === 'string' ? photo.answerName : null,
        }))
    : []
  safeRoom.photosCount = typeof room.photosCount === 'number' ? room.photosCount : safeRoom.photos.length
  safeRoom.photoGuessedPlayerIds = stringList(room.photoGuessedPlayerIds)
  safeRoom.myPhotoGuesses = stringMap(room.myPhotoGuesses)
  safeRoom.photoGuesses = {}
  if (isReveal && room.photoGuesses && typeof room.photoGuesses === 'object') {
    for (const [guesserId, guesses] of Object.entries(room.photoGuesses)) {
      safeRoom.photoGuesses[guesserId] = stringMap(guesses)
    }
  }

  if (isReveal && room.answers && typeof room.answers === 'object') {
    safeRoom.answers = {}
    for (const [playerId, playerAnswers] of Object.entries(room.answers)) {
      safeRoom.answers[playerId] = indexMap(playerAnswers)
    }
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

/** Who Knows Me Better?: host picks the spotlight (LOBBY). Also sets the room to KNOWS_ME. */
export function setSpotlight(roomCode, playerToken, spotlightPlayerId) {
  return postRoomAction('setSpotlight', { roomCode, playerToken, spotlightPlayerId })
}

/** Who Knows Me Better?: host moves LOBBY → QUESTIONS. */
export function startQuestions(roomCode, playerToken, spotlightPlayerId) {
  return postRoomAction('startQuestions', { roomCode, playerToken, spotlightPlayerId })
}

/** Who Knows Me Better?: `questions` is [{ prompt, options: [..2–6], correctIndex }]. */
export function submitQuestions(roomCode, playerToken, questions) {
  return postRoomAction('submitQuestions', { roomCode, playerToken, questions })
}

/** Who Knows Me Better?: `answers` maps questionId → chosen option index. */
export function submitAnswers(roomCode, playerToken, answers) {
  return postRoomAction('submitAnswers', { roomCode, playerToken, answers })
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

/** Who Knows Me Better?: host moves ANSWER → REVEAL and scores (10 per correct answer). */
export function revealKnowsMe(roomCode, playerToken) {
  return postRoomAction('revealKnowsMe', { roomCode, playerToken })
}

/** Imposter: host moves LOBBY → CLUE (needs at least 3 players). */
export function startImposter(roomCode, playerToken) {
  return postRoomAction('startImposter', { roomCode, playerToken })
}

/** Imposter: one short clue per player during CLUE. */
export function submitClue(roomCode, playerToken, text) {
  return postRoomAction('submitClue', { roomCode, playerToken, text })
}

/** Imposter: host moves CLUE → VOTE. */
export function startImposterVote(roomCode, playerToken) {
  return postRoomAction('startImposterVote', { roomCode, playerToken })
}

/** Imposter: one vote per player during VOTE (not for yourself). */
export function submitImposterVote(roomCode, playerToken, targetPlayerId) {
  return postRoomAction('submitImposterVote', { roomCode, playerToken, targetPlayerId })
}

/** Imposter: host moves VOTE → REVEAL and scores. */
export function revealImposter(roomCode, playerToken) {
  return postRoomAction('revealImposter', { roomCode, playerToken })
}

/** Who Is That?: host moves LOBBY → UPLOAD. */
export function startWhoIsThat(roomCode, playerToken) {
  return postRoomAction('startWhoIsThat', { roomCode, playerToken })
}

/**
 * Who Is That?: upload one image for the host. Asks the backend for a pre-signed S3 URL
 * (getUploadUrl), PUTs the file there, and returns the viewUrl to pass to addPhoto.
 */
export async function uploadPhoto(roomCode, playerToken, blob) {
  const data = await postAction('getUploadUrl', { roomCode, playerToken, contentType: blob.type })
  if (typeof data.uploadUrl !== 'string' || typeof data.viewUrl !== 'string') {
    throw new Error('The game API did not return an upload URL.')
  }

  let response
  try {
    response = await fetch(data.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': blob.type },
      body: blob,
    })
  } catch (error) {
    throw new Error('Could not upload the photo. Check your connection and try again.', {
      cause: error,
    })
  }
  if (!response.ok) {
    throw new Error(`The photo upload failed (HTTP ${response.status}).`)
  }
  return data.viewUrl
}

/** Who Is That?: host adds an uploaded photo with the right name and optional choices. */
export function addPhoto(roomCode, playerToken, imageUrl, answerName, options) {
  return postRoomAction('addPhoto', {
    roomCode,
    playerToken,
    imageUrl,
    answerName,
    ...(options && options.length > 0 ? { options } : {}),
  })
}

/** Who Is That?: host moves UPLOAD → GUESS (needs at least one photo). */
export function startPhotoGuess(roomCode, playerToken) {
  return postRoomAction('startPhotoGuess', { roomCode, playerToken })
}

/** Who Is That?: a non-host player submits { [photoId]: answerString }. */
export function submitPhotoGuesses(roomCode, playerToken, guesses) {
  return postRoomAction('submitPhotoGuesses', { roomCode, playerToken, guesses })
}

/** Who Is That?: host moves GUESS → REVEAL and scores (+10 per correct name). */
export function revealWhoIsThat(roomCode, playerToken) {
  return postRoomAction('revealWhoIsThat', { roomCode, playerToken })
}

export function revealAndScore(roomCode, playerToken) {
  return postRoomAction('revealAndScore', { roomCode, playerToken })
}

export function resetRoom(roomCode, playerToken, gameType) {
  return postRoomAction('resetRoom', { roomCode, playerToken, gameType })
}
