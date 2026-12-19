const API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim()
const PHASES = new Set(['LOBBY', 'SUBMIT', 'VOTE', 'REVEAL'])

function requireRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`The API returned an invalid ${label}.`)
  }
  return value
}

function sanitizeRoom(value) {
  const room = requireRecord(value, 'room')
  if (
    typeof room.roomCode !== 'string' ||
    typeof room.hostName !== 'string' ||
    !PHASES.has(room.phase) ||
    !Array.isArray(room.players) ||
    !Array.isArray(room.confessions)
  ) {
    throw new Error('The API returned a room with an invalid structure.')
  }

  const safeRoom = {
    roomCode: room.roomCode,
    hostName: room.hostName,
    phase: room.phase,
    players: room.players.map((player) => {
      if (!player || typeof player.name !== 'string') {
        throw new Error('The API returned a player with an invalid structure.')
      }

      if (room.phase !== 'REVEAL') {
        return { name: player.name }
      }
      if (typeof player.score !== 'number') {
        throw new Error('The API returned a revealed player without a valid score.')
      }
      return { name: player.name, score: player.score }
    }),
  }

  if (room.phase === 'SUBMIT') {
    safeRoom.confessionCount = room.confessions.length
  }

  if (room.phase === 'VOTE' || room.phase === 'REVEAL') {
    safeRoom.confessions = room.confessions.map((confession) => {
      if (
        !confession ||
        typeof confession.id !== 'string' ||
        typeof confession.text !== 'string'
      ) {
        throw new Error('The API returned a confession with an invalid structure.')
      }

      if (room.phase === 'REVEAL') {
        if (typeof confession.author !== 'string') {
          throw new Error('The API returned a revealed confession without an author.')
        }
        return { id: confession.id, text: confession.text, author: confession.author }
      }

      return { id: confession.id, text: confession.text }
    })
  }

  if (room.phase === 'REVEAL') {
    const guesses = requireRecord(room.guesses, 'guesses')
    safeRoom.guesses = {}
    for (const [playerName, playerGuessesValue] of Object.entries(guesses)) {
      const playerGuesses = requireRecord(playerGuessesValue, 'player guesses')
      safeRoom.guesses[playerName] = {}
      for (const [confessionId, guessedName] of Object.entries(playerGuesses)) {
        if (typeof guessedName !== 'string') {
          throw new Error('The API returned a guess with an invalid structure.')
        }
        safeRoom.guesses[playerName][confessionId] = guessedName
      }
    }
  }

  return safeRoom
}

async function postAction(action, fields) {
  if (!API_URL) {
    throw new Error('API is not configured. Set VITE_API_BASE_URL to the Lambda Function URL.')
  }

  let response
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }),
    })
  } catch (error) {
    throw new Error(
      'Could not reach the game API. Check your network connection and the Lambda CORS settings.',
      { cause: error },
    )
  }

  let data
  try {
    data = await response.json()
  } catch {
    if (!response.ok) {
      throw new Error(`The game API request failed (HTTP ${response.status}).`)
    }
    throw new Error('The game API returned an invalid JSON response.')
  }

  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `The game API request failed (HTTP ${response.status}).`
    throw new Error(message)
  }

  return requireRecord(data, 'response')
}

async function postRoomAction(action, fields) {
  const data = await postAction(action, fields)
  return { room: sanitizeRoom(data.room) }
}

export async function createRoom(hostName) {
  const data = await postAction('createRoom', { hostName })
  if (typeof data.roomCode !== 'string') {
    throw new Error('The game API did not return a room code.')
  }
  return { roomCode: data.roomCode, room: sanitizeRoom(data.room) }
}

export function getRoom(roomCode) {
  return postRoomAction('getRoom', { roomCode })
}

export function joinRoom(roomCode, playerName) {
  return postRoomAction('joinRoom', { roomCode, playerName })
}

export function startGame(roomCode) {
  return postRoomAction('startGame', { roomCode })
}

export function submitConfession(roomCode, playerName, text) {
  return postRoomAction('submitConfession', { roomCode, playerName, text })
}

export function startVoting(roomCode) {
  return postRoomAction('startVoting', { roomCode })
}

export function submitGuesses(roomCode, playerName, guesses) {
  return postRoomAction('submitGuesses', { roomCode, playerName, guesses })
}

export function revealAndScore(roomCode) {
  return postRoomAction('revealAndScore', { roomCode })
}
