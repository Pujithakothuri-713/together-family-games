import { useEffect, useRef, useState } from 'react'
import Button from '../../components/Button.jsx'
import Confetti from '../../components/Confetti.jsx'
import GameStage from '../../components/GameStage.jsx'
import Scoreboard from '../../components/Scoreboard.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'
import { serverNow } from '../../services/api.js'

const SUPPORTED_GAME_ID = 'guess-who-did-it'
/** Backend phases in which a Guess Who Did It? round is in progress (LOBBY is not one). */
const ROUND_PHASES = new Set(['SUBMIT', 'VOTE', 'REVEAL'])
const PHASE_STEPS = [
  { key: 'LOBBY', label: 'Ready' },
  { key: 'SUBMIT', label: 'Confess' },
  { key: 'VOTE', label: 'Guess' },
  { key: 'REVEAL', label: 'Reveal' },
]

function formatTimeLeft(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export default function GameScreen({ gameId }) {
  const game = getGameById(gameId)
  const {
    isHost,
    playerId,
    room,
    myConfession,
    syncError,
    startGame,
    submitConfession,
    startVoting,
    submitGuesses,
    revealAndScore,
    resetRoom,
  } = useGame()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confessionText, setConfessionText] = useState('')
  const [guesses, setGuesses] = useState({})
  const [now, setNow] = useState(() => serverNow())
  const autoRevealedRound = useRef(null)
  // Playable only when the room is actually set up for Guess Who Did It?.
  const supported = gameId === SUPPORTED_GAME_ID && room.gameType === 'GUESS_WHO'
  const backTo = isHost ? '/games' : '/lobby'

  // Derived from saved/server state, so they survive a page reload.
  const hasSubmittedConfession = room.myConfessionSubmitted || Boolean(myConfession)
  const hasSubmittedGuesses = Object.keys(room.myGuesses ?? {}).length > 0
  const votingClosed =
    room.phase === 'VOTE' && room.voteEndsAt !== null && now >= room.voteEndsAt

  useEffect(() => {
    document.title = `${game?.title ?? 'Game'} — Together`
  }, [game])

  // Tick once a second during voting for the countdown.
  useEffect(() => {
    if (room.phase !== 'VOTE') return undefined
    const id = window.setInterval(() => setNow(serverNow()), 1000)
    return () => window.clearInterval(id)
  }, [room.phase])

  // When the voting timer runs out, the host's app reveals the results (once per round).
  useEffect(() => {
    if (!supported || !isHost || !votingClosed || autoRevealedRound.current === room.round) return
    autoRevealedRound.current = room.round
    revealAndScore().catch((err) => setError(err.message || 'Could not reveal the results.'))
  }, [supported, isHost, votingClosed, room.round, revealAndScore])

  if (!game) {
    return null
  }

  const nameOf = (id) => room.players.find((player) => player.playerId === id)?.name ?? 'someone'
  const isMine = (confession) =>
    confession.isMine || (myConfession !== null && confession.text === myConfession.text)
  const otherPlayers = room.players.filter((player) => player.playerId !== playerId)

  async function runAction(action) {
    setError('')
    setLoading(true)
    try {
      await action()
    } catch (err) {
      setError(err.message || 'The game action failed.')
    } finally {
      setLoading(false)
    }
  }

  async function onSubmitConfession(event) {
    event.preventDefault()
    const text = confessionText.trim()
    if (!text) {
      setError('Write a confession before submitting.')
      return
    }

    await runAction(async () => {
      await submitConfession(text)
      setConfessionText('')
    })
  }

  async function onSubmitGuesses(event) {
    event.preventDefault()
    // Only send guesses for confessions in this round that are not the player's own.
    const selectedGuesses = {}
    for (const confession of room.confessions) {
      const guessedId = guesses[confession.id]
      if (guessedId && !isMine(confession)) selectedGuesses[confession.id] = guessedId
    }
    if (Object.keys(selectedGuesses).length === 0) {
      setError('Choose a player for at least one confession.')
      return
    }

    await runAction(async () => {
      await submitGuesses(selectedGuesses)
      setGuesses({})
    })
  }

  async function onPlayAgain() {
    await runAction(async () => {
      await resetRoom()
      setGuesses({})
    })
  }

  // True only once a round is running. In LOBBY the rules and the start/waiting panel show instead.
  const isGuessGame = supported && ROUND_PHASES.has(room.phase)

  const mood =
    room.phase === 'REVEAL' && isGuessGame
      ? 'happy'
      : (room.phase === 'SUBMIT' && hasSubmittedConfession) || (room.phase === 'VOTE' && hasSubmittedGuesses)
        ? 'happy'
        : room.phase === 'VOTE'
          ? 'think'
          : 'idle'
  const timeLeft = room.voteEndsAt !== null ? room.voteEndsAt - now : null

  return (
    <GameStage
      game={game}
      mascot="detective"
      mascotColor={5}
      mood={mood}
      theme="mustard"
      phases={PHASE_STEPS}
      phase={isGuessGame ? room.phase : 'LOBBY'}
      backTo={backTo}
      backLabel={isHost ? 'All games' : 'Lobby'}
    >
      {!isGuessGame ? (
        <>
          <p className="lede">{game.description}</p>
          <ol className="steps">
            {game.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {supported ? (
            room.phase === 'LOBBY' && isHost ? (
              <div className="form-actions">
                <Button onClick={() => runAction(startGame)} disabled={loading} size="lg">
                  {loading ? 'Starting…' : '▶ Start confession round'}
                </Button>
                <Button to="/lobby" variant="ghost">
                  Open lobby
                </Button>
              </div>
            ) : (
              <div className="status-card" role="status">
                <p>Waiting for the host to start the confession round.</p>
                <Button to="/lobby" variant="ghost" size="sm">
                  Open lobby
                </Button>
              </div>
            )
          ) : (
            <div className="status-card" role="status">
              <p>
                {gameId === SUPPORTED_GAME_ID
                  ? 'This room is set up for a different game. The host can switch games between rounds.'
                  : 'This game is not connected to the backend yet.'}
              </p>
              <Button to="/lobby" variant="ghost" size="sm">
                Open lobby
              </Button>
            </div>
          )}
        </>
      ) : null}

      {isGuessGame && room.phase === 'SUBMIT' ? (
        <section>
          <h2>Write a secret truth</h2>
          <p className="lede">Submit a true story about you. Nobody sees who wrote it until the reveal.</p>
          <div className="chip-row">
            <span className="chip">{room.players.length} players</span>
            <span className="chip chip--accent">{room.confessionCount} confessions in</span>
          </div>
          <p className="note">Players: {room.players.map((player) => player.name).join(', ')}</p>
          {hasSubmittedConfession ? (
            <p className="status-card status-card--done" role="status">
              Your confession was submitted. Waiting for the next phase.
            </p>
          ) : (
            <form onSubmit={onSubmitConfession}>
              <div className="field">
                <label htmlFor="confession">Your confession</label>
                <textarea
                  id="confession"
                  value={confessionText}
                  onChange={(event) => setConfessionText(event.target.value)}
                  rows={4}
                  required
                  placeholder="I once ate a whole cake by myself…"
                />
              </div>
              <div className="form-actions">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit confession'}
                </Button>
              </div>
            </form>
          )}
          {isHost ? (
            <div className="host-bar">
              <span className="pixel-label">Host</span>
              <Button onClick={() => runAction(startVoting)} disabled={loading} variant="teal">
                {loading ? 'Starting voting…' : 'Start voting'}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {isGuessGame && room.phase === 'VOTE' ? (
        <section>
          <div className="section-head">
            <h2>Who did it?</h2>
            {timeLeft !== null ? (
              <p className={timeLeft < 15000 ? 'timer timer--low' : 'timer'} role="timer">
                {votingClosed ? 'Time up' : formatTimeLeft(timeLeft)}
              </p>
            ) : null}
          </div>
          <p className="lede">Read each story and choose who you think wrote it.</p>
          {hasSubmittedGuesses ? (
            <p className="status-card status-card--done" role="status">
              Your guesses were submitted. Waiting for the reveal.
            </p>
          ) : votingClosed ? (
            <p className="status-card" role="status">Voting has closed.</p>
          ) : (
            <form onSubmit={onSubmitGuesses}>
              {room.confessions.map((confession, index) => (
                <div className="clue-card" key={confession.id}>
                  <label htmlFor={`guess-${confession.id}`}>
                    <span className="clue-num">#{index + 1}</span>
                    <span className="clue-text">“{confession.text}”</span>
                  </label>
                  {isMine(confession) ? (
                    <p className="badge">This one is yours</p>
                  ) : (
                    <select
                      id={`guess-${confession.id}`}
                      value={guesses[confession.id] ?? ''}
                      onChange={(event) =>
                        setGuesses((current) => ({
                          ...current,
                          [confession.id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">Choose a player</option>
                      {otherPlayers.map((player) => (
                        <option key={player.playerId} value={player.playerId}>
                          {player.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
              <div className="form-actions">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit guesses'}
                </Button>
              </div>
            </form>
          )}
          {isHost ? (
            <div className="host-bar">
              <span className="pixel-label">Host</span>
              <Button onClick={() => runAction(revealAndScore)} disabled={loading} variant="teal">
                {loading ? 'Revealing…' : 'Reveal and score'}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {isGuessGame && room.phase === 'REVEAL' ? (
        <section>
          <Confetti key={room.round} />
          <h2 className="reveal-title">Confessions revealed!</h2>
          <div className="reveal-grid">
            {room.confessions.map((confession) => (
              <article className="reveal-card" key={confession.id}>
                <p className="clue-text">“{confession.text}”</p>
                <p className="reveal-answer">
                  Written by <strong>{confession.author || nameOf(confession.authorId)}</strong>
                </p>
                <ul className="guess-list">
                  {Object.entries(room.guesses ?? {}).map(([voterId, voterGuesses]) => {
                    const guessed = voterGuesses[confession.id]
                    const right = guessed && guessed === confession.authorId
                    return (
                      <li key={voterId} className={right ? 'is-right' : ''}>
                        {nameOf(voterId)} guessed {guessed ? nameOf(guessed) : 'no one'}
                        {right ? <span className="tick" aria-label="correct"> ✓</span> : null}
                      </li>
                    )
                  })}
                </ul>
              </article>
            ))}
          </div>
          <Scoreboard players={room.players} notes={{ [room.hostId]: 'host' }} />
          {isHost ? (
            <div className="form-actions">
              <Button onClick={onPlayAgain} disabled={loading} size="lg">
                {loading ? 'Resetting…' : '↻ Play again'}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {syncError ? <p className="note" role="status">{syncError}</p> : null}
    </GameStage>
  )
}
