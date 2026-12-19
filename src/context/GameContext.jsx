import { createContext, useContext, useMemo, useState } from 'react'
import {
  createRoom as createRoomRequest,
  getRoom as getRoomRequest,
  joinRoom as joinRoomRequest,
  revealAndScore as revealAndScoreRequest,
  startGame as startGameRequest,
  startVoting as startVotingRequest,
  submitConfession as submitConfessionRequest,
  submitGuesses as submitGuessesRequest,
} from '../services/api.js'
import { validateNickname, validateRoomCode } from '../utils/validation.js'

const GameContext = createContext(null)

const emptyRoom = {
  code: '',
  hostName: '',
  players: [],
  selectedGameId: null,
  phase: null,
  confessionCount: 0,
  confessions: [],
  guesses: null,
  isMock: false,
}

function mapRoom(apiRoom, selectedGameId = null) {
  return {
    ...apiRoom,
    code: apiRoom.roomCode,
    selectedGameId,
    isMock: false,
    players: apiRoom.players.map((player) => ({
      ...player,
      id: player.name,
      nickname: player.name,
    })),
  }
}

export function GameProvider({ children }) {
  const [nickname, setNickname] = useState('')
  const [room, setRoom] = useState(emptyRoom)

  const inRoom = Boolean(room.code)
  const isHost =
    Boolean(room.hostName) &&
    room.hostName.toLocaleLowerCase() === nickname.toLocaleLowerCase()

  async function createRoom(rawNickname) {
    const error = validateNickname(rawNickname)
    if (error) {
      throw new Error(error)
    }

    const trimmed = rawNickname.trim()
    const result = await createRoomRequest(trimmed)
    setNickname(trimmed)
    setRoom(mapRoom(result.room))
    return { code: result.roomCode }
  }

  async function joinRoom(rawCode, rawNickname) {
    const nicknameError = validateNickname(rawNickname)
    if (nicknameError) {
      throw new Error(nicknameError)
    }

    const codeError = validateRoomCode(rawCode)
    if (codeError) {
      throw new Error(codeError)
    }

    const trimmedNickname = rawNickname.trim()
    const code = rawCode.trim().toUpperCase()
    const result = await joinRoomRequest(code, trimmedNickname)
    setNickname(trimmedNickname)
    setRoom(mapRoom(result.room))
    return { code: result.room.roomCode }
  }

  async function refreshRoom() {
    if (!room.code) {
      throw new Error('Join a room before refreshing its details.')
    }

    const result = await getRoomRequest(room.code)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  function selectGame(gameId) {
    if (!isHost) return
    setRoom((current) => ({ ...current, selectedGameId: gameId }))
  }

  async function startGame() {
    const result = await startGameRequest(room.code)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  async function submitConfession(text) {
    const result = await submitConfessionRequest(room.code, nickname, text)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  async function startVoting() {
    const result = await startVotingRequest(room.code)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  async function submitGuesses(guesses) {
    const result = await submitGuessesRequest(room.code, nickname, guesses)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  async function revealAndScore() {
    const result = await revealAndScoreRequest(room.code)
    setRoom(mapRoom(result.room, room.selectedGameId))
  }

  function leaveRoom() {
    setNickname('')
    setRoom(emptyRoom)
  }

  const value = useMemo(
    () => ({
      nickname,
      isHost,
      room,
      inRoom,
      createRoom,
      joinRoom,
      refreshRoom,
      selectGame,
      startGame,
      submitConfession,
      startVoting,
      submitGuesses,
      revealAndScore,
      leaveRoom,
    }),
    [nickname, isHost, room, inRoom],
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame() {
  const context = useContext(GameContext)
  if (!context) {
    throw new Error('useGame must be used inside GameProvider')
  }
  return context
}
