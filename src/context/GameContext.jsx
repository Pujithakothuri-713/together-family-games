import { createContext, useContext, useMemo, useState } from 'react'
import { buildDemoPlayers, generateMockRoomCode } from '../data/mockLobby.js'
import { delay } from '../utils/delay.js'
import { validateNickname, validateRoomCode } from '../utils/validation.js'

const GameContext = createContext(null)

const emptyRoom = {
  code: '',
  players: [],
  selectedGameId: null,
  isMock: true,
  status: 'idle',
}

export function GameProvider({ children }) {
  const [nickname, setNickname] = useState('')
  const [isHost, setIsHost] = useState(false)
  const [room, setRoom] = useState(emptyRoom)

  const inRoom = Boolean(room.code)

  async function createMockRoom(rawNickname) {
    const error = validateNickname(rawNickname)
    if (error) {
      throw new Error(error)
    }

    // TEMPORARY MOCK: no AWS call. Creates local demo lobby state only.
    await delay(700)

    const trimmed = rawNickname.trim()
    const code = generateMockRoomCode()

    setNickname(trimmed)
    setIsHost(true)
    setRoom({
      code,
      players: buildDemoPlayers(trimmed, true),
      selectedGameId: null,
      isMock: true,
      status: 'waiting',
    })

    return { code }
  }

  async function joinMockRoom(rawCode, rawNickname) {
    const nicknameError = validateNickname(rawNickname)
    if (nicknameError) {
      throw new Error(nicknameError)
    }

    const codeError = validateRoomCode(rawCode)
    if (codeError) {
      throw new Error(codeError)
    }

    // TEMPORARY MOCK: any well-formed code is accepted. Nothing is joined on a server.
    await delay(700)

    const trimmed = rawNickname.trim()
    const code = rawCode.trim().toUpperCase()

    setNickname(trimmed)
    setIsHost(false)
    setRoom({
      code,
      players: buildDemoPlayers(trimmed, false),
      selectedGameId: null,
      isMock: true,
      status: 'waiting',
    })

    return { code }
  }

  function selectGame(gameId) {
    if (!isHost) return
    setRoom((current) => ({ ...current, selectedGameId: gameId }))
  }

  function leaveRoom() {
    setIsHost(false)
    setRoom(emptyRoom)
  }

  const value = useMemo(
    () => ({
      nickname,
      isHost,
      room,
      inRoom,
      createMockRoom,
      joinMockRoom,
      selectGame,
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
