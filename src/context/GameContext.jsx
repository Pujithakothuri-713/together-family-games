import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  addPhoto as addPhotoRequest,
  createRoom as createRoomRequest,
  getRoom as getRoomRequest,
  joinRoom as joinRoomRequest,
  resetRoom as resetRoomRequest,
  revealAndScore as revealAndScoreRequest,
  revealImposter as revealImposterRequest,
  revealWhoIsThat as revealWhoIsThatRequest,
  revealKnowsMe as revealKnowsMeRequest,
  setSpotlight as setSpotlightRequest,
  startGame as startGameRequest,
  startImposter as startImposterRequest,
  startImposterVote as startImposterVoteRequest,
  startPhotoGuess as startPhotoGuessRequest,
  startWhoIsThat as startWhoIsThatRequest,
  startQuestions as startQuestionsRequest,
  startVoting as startVotingRequest,
  submitAnswers as submitAnswersRequest,
  submitClue as submitClueRequest,
  submitImposterVote as submitImposterVoteRequest,
  submitPhotoGuesses as submitPhotoGuessesRequest,
  submitConfession as submitConfessionRequest,
  submitGuesses as submitGuessesRequest,
  submitQuestions as submitQuestionsRequest,
  uploadPhoto as uploadPhotoRequest,
} from '../services/api.js'
import { getGameById, getGameByType } from '../data/games.js'
import { validateNickname, validateRoomCode } from '../utils/validation.js'

const GameContext = createContext(null)

/** How long to wait between the end of one room poll and the start of the next. */
const POLL_INTERVAL_MS = 2500
/** Show a "reconnecting" note only after this many polls fail in a row. */
const FAILURES_BEFORE_WARNING = 2
/** localStorage key for this device's seat: { roomCode, playerId, playerToken, nickname, myConfession }. */
const SESSION_KEY = 'together.session'

const emptyRoom = {
  code: '',
  hostId: null,
  hostName: '',
  players: [],
  selectedGameId: null,
  phase: null,
  round: 1,
  voteEndsAt: null,
  confessionCount: 0,
  confessions: [],
  myGuesses: {},
  guesses: null,
  spotlightId: null,
  questions: [],
  myAnswers: {},
  answeredPlayerIds: [],
  answers: null,
  myRole: null,
  myWord: null,
  clues: [],
  submittedCluePlayerIds: [],
  votedPlayerIds: [],
  myImposterVote: null,
  imposterId: null,
  secretWord: null,
  accusedPlayerId: null,
  imposterCaught: null,
  imposterVotes: {},
  photos: [],
  photosCount: 0,
  photoGuessedPlayerIds: [],
  myPhotoGuesses: {},
  photoGuesses: {},
  isMock: false,
}

function loadSession() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? 'null')
    if (
      saved &&
      typeof saved.roomCode === 'string' &&
      typeof saved.playerId === 'string' &&
      typeof saved.playerToken === 'string' &&
      typeof saved.nickname === 'string'
    ) {
      return saved
    }
  } catch {
    // Corrupt or unavailable storage: start without a session.
  }
  return null
}

function mapRoom(apiRoom) {
  return {
    ...apiRoom,
    code: apiRoom.roomCode,
    // The game the room is set up for, as stored on the backend, so every player sees the same one.
    selectedGameId: getGameByType(apiRoom.gameType)?.id ?? null,
    isMock: false,
    players: apiRoom.players.map((player) => ({
      ...player,
      id: player.playerId,
      nickname: player.name,
    })),
  }
}

/** Rooms are small plain objects built by mapRoom, so a JSON comparison is enough. */
function isSameRoom(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function GameProvider({ children }) {
  const [session, setSession] = useState(loadSession)
  const [room, setRoom] = useState(emptyRoom)
  const [syncError, setSyncError] = useState('')

  /*
   * Bumped whenever one of this player's own actions starts or finishes.
   * A poll that began before the bump may carry older data, so its result is dropped
   * instead of overwriting the fresher room returned by the action.
   */
  const actionVersion = useRef(0)

  const nickname = session?.nickname ?? ''
  const playerId = session?.playerId ?? null
  const playerToken = session?.playerToken ?? null
  const sessionRoomCode = session?.roomCode ?? ''
  const inRoom = Boolean(room.code)
  // A saved seat exists but its room has not loaded yet (e.g. right after a page reload).
  const restoring = Boolean(session) && !inRoom
  const isHost = Boolean(playerId) && room.hostId === playerId
  // The confession this device submitted in the current round (the backend hides authors).
  const myConfession =
    session?.myConfession && session.myConfession.round === room.round ? session.myConfession : null

  // Keep the saved seat in localStorage so a reload stays in the room.
  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      } else {
        window.localStorage.removeItem(SESSION_KEY)
      }
    } catch {
      // Storage unavailable (private mode quotas etc.): the game still works without reload support.
    }
  }, [session])

  function endSession() {
    actionVersion.current += 1
    setSession(null)
    setSyncError('')
    setRoom(emptyRoom)
  }

  /* Apply a room returned by an API call. */
  function applyRoom(apiRoom) {
    actionVersion.current += 1
    setRoom((current) => {
      const next = mapRoom(apiRoom)
      return isSameRoom(current, next) ? current : next
    })
  }

  /* Run a room action (startGame, submitGuesses, …) and apply its returned room. */
  async function runRoomAction(request) {
    if (!session) {
      throw new Error('Join a room first.')
    }
    actionVersion.current += 1
    const result = await request()
    applyRoom(result.room)
  }

  /*
   * Automatic room polling.
   * Runs while this device has a seat, wherever the player is in the app. The first poll runs
   * immediately, which also restores the room after a page reload.
   * Uses a chain of timeouts rather than setInterval, so requests can never overlap.
   */
  useEffect(() => {
    if (!sessionRoomCode || !playerToken) {
      return undefined
    }

    let stopped = false
    let timerId = null
    let controller = null
    let failures = 0

    function schedule() {
      if (stopped || timerId !== null || controller !== null) return
      // Pause while the tab is in the background; the visibility listener resumes it.
      if (document.visibilityState === 'hidden') return
      timerId = window.setTimeout(poll, POLL_INTERVAL_MS)
    }

    async function poll() {
      timerId = null
      if (stopped) return

      controller = new AbortController()
      const versionAtStart = actionVersion.current
      try {
        const result = await getRoomRequest(sessionRoomCode, playerToken, {
          signal: controller.signal,
        })
        if (stopped) return

        failures = 0
        setSyncError('')
        if (actionVersion.current !== versionAtStart) return

        setRoom((current) => {
          // Ignore the response if the player switched rooms meanwhile.
          if (current.code && current.code !== sessionRoomCode) return current
          const next = mapRoom(result.room)
          // Returning the same object tells React nothing changed, so nothing re-renders.
          return isSameRoom(current, next) ? current : next
        })
      } catch (error) {
        if (stopped) return
        // The room expired or this seat is no longer valid: drop the saved session.
        if (error?.status === 401 || error?.status === 404) {
          stopped = true
          endSession()
          return
        }
        failures += 1
        if (failures >= FAILURES_BEFORE_WARNING) {
          setSyncError('Lost connection to the game server. Retrying…')
        }
      } finally {
        controller = null
        schedule()
      }
    }

    function onVisibilityChange() {
      // Coming back to the tab: fetch straight away instead of waiting.
      if (document.visibilityState === 'visible' && timerId === null && controller === null) {
        poll()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    poll()

    return () => {
      stopped = true
      if (timerId !== null) window.clearTimeout(timerId)
      controller?.abort()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    // endSession only uses state setters and a ref, so it is safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionRoomCode, playerToken])

  async function createRoom(rawNickname) {
    const error = validateNickname(rawNickname)
    if (error) {
      throw new Error(error)
    }

    const trimmed = rawNickname.trim()
    const result = await createRoomRequest(trimmed, 'GUESS_WHO')
    actionVersion.current += 1
    setSession({
      roomCode: result.roomCode,
      playerId: result.playerId,
      playerToken: result.playerToken,
      nickname: trimmed,
    })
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
    actionVersion.current += 1
    setSession({
      roomCode: result.room.roomCode,
      playerId: result.playerId,
      playerToken: result.playerToken,
      nickname: trimmedNickname,
    })
    setRoom(mapRoom(result.room))
    return { code: result.room.roomCode }
  }

  async function refreshRoom() {
    await runRoomAction(() => getRoomRequest(room.code, playerToken))
  }

  /*
   * Host picks a game. For games the backend supports, switch the room's gameType with resetRoom
   * (allowed between rounds: in LOBBY or after REVEAL). Preview-only games change nothing.
   */
  async function selectGame(gameId) {
    if (!isHost) return
    const gameType = getGameById(gameId)?.gameType
    if (!gameType) return
    const betweenRounds = room.phase === 'LOBBY' || room.phase === 'REVEAL'
    if (!betweenRounds) return
    if (room.phase === 'LOBBY' && room.gameType === gameType) return
    await runRoomAction(() => resetRoomRequest(room.code, playerToken, gameType))
  }

  async function startGame() {
    await runRoomAction(() => startGameRequest(room.code, playerToken))
  }

  /** Who Knows Me Better?: host picks the spotlight player in the lobby. */
  async function setSpotlight(spotlightPlayerId) {
    await runRoomAction(() => setSpotlightRequest(room.code, playerToken, spotlightPlayerId))
  }

  /** Who Knows Me Better?: host starts the QUESTIONS phase. */
  async function startQuestions(spotlightPlayerId) {
    await runRoomAction(() => startQuestionsRequest(room.code, playerToken, spotlightPlayerId))
  }

  async function revealKnowsMe() {
    await runRoomAction(() => revealKnowsMeRequest(room.code, playerToken))
  }

  async function submitConfession(text) {
    const round = room.round
    try {
      await runRoomAction(() => submitConfessionRequest(room.code, playerToken, text))
    } catch (error) {
      // Already submitted this round (e.g. before a reload): treat it as done.
      if (error?.code !== 'DUPLICATE_SUBMISSION') throw error
    }
    // Remember it on this device so the player can't guess their own confession later.
    setSession((current) => (current ? { ...current, myConfession: { round, text } } : current))
  }

  async function startVoting() {
    await runRoomAction(() => startVotingRequest(room.code, playerToken))
  }

  /** `guesses` maps confessionId → guessed playerId. */
  async function submitGuesses(guesses) {
    await runRoomAction(() => submitGuessesRequest(room.code, playerToken, guesses))
  }

  /** Who Knows Me Better?: spotlight submits [{ prompt, options, correctIndex }]. */
  async function submitQuestions(questions) {
    await runRoomAction(() => submitQuestionsRequest(room.code, playerToken, questions))
  }

  /** Who Knows Me Better?: `answers` maps questionId → option index. */
  async function submitAnswers(answers) {
    await runRoomAction(() => submitAnswersRequest(room.code, playerToken, answers))
  }

  async function startImposter() {
    await runRoomAction(() => startImposterRequest(room.code, playerToken))
  }

  async function submitClue(text) {
    await runRoomAction(() => submitClueRequest(room.code, playerToken, text))
  }

  async function startImposterVote() {
    await runRoomAction(() => startImposterVoteRequest(room.code, playerToken))
  }

  async function submitImposterVote(targetPlayerId) {
    await runRoomAction(() => submitImposterVoteRequest(room.code, playerToken, targetPlayerId))
  }

  async function revealImposter() {
    await runRoomAction(() => revealImposterRequest(room.code, playerToken))
  }

  async function startWhoIsThat() {
    await runRoomAction(() => startWhoIsThatRequest(room.code, playerToken))
  }

  /** Who Is That?: upload the image to S3, then register it with its answer. Returns imageUrl. */
  async function addPhoto(blob, answerName, options) {
    const imageUrl = await uploadPhotoRequest(room.code, playerToken, blob)
    await runRoomAction(() => addPhotoRequest(room.code, playerToken, imageUrl, answerName, options))
    return imageUrl
  }

  async function startPhotoGuess() {
    await runRoomAction(() => startPhotoGuessRequest(room.code, playerToken))
  }

  async function submitPhotoGuesses(guesses) {
    await runRoomAction(() => submitPhotoGuessesRequest(room.code, playerToken, guesses))
  }

  async function revealWhoIsThat() {
    await runRoomAction(() => revealWhoIsThatRequest(room.code, playerToken))
  }

  async function revealAndScore() {
    await runRoomAction(() => revealAndScoreRequest(room.code, playerToken))
  }

  async function resetRoom() {
    await runRoomAction(() => resetRoomRequest(room.code, playerToken, room.gameType))
  }

  function leaveRoom() {
    endSession()
  }

  const value = useMemo(
    () => ({
      nickname,
      playerId,
      isHost,
      room,
      inRoom,
      restoring,
      myConfession,
      syncError,
      createRoom,
      joinRoom,
      refreshRoom,
      selectGame,
      startGame,
      submitConfession,
      startVoting,
      submitGuesses,
      setSpotlight,
      startQuestions,
      submitQuestions,
      submitAnswers,
      revealKnowsMe,
      startImposter,
      submitClue,
      startImposterVote,
      submitImposterVote,
      revealImposter,
      startWhoIsThat,
      addPhoto,
      startPhotoGuess,
      submitPhotoGuesses,
      revealWhoIsThat,
      revealAndScore,
      resetRoom,
      leaveRoom,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nickname, playerId, playerToken, isHost, room, inRoom, restoring, myConfession, syncError],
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
