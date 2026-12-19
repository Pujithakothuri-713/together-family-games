import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/Button.jsx'
import Picture from '../../components/Picture.jsx'
import Shell from '../../components/Shell.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'
import { serverNow } from '../../services/api.js'

const SUPPORTED_GAME_ID = 'guess-who-did-it'
/** Backend phases in which a Guess Who Did It? round is in progress (LOBBY is not one). */
const ROUND_PHASES = new Set(['SUBMIT', 'VOTE', 'REVEAL'])

function formatTimeLeft(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export default function GameScreen({ gameId, art }) {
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

  return (
    <Shell>
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={16} aria-hidden="true" />
        {isHost ? 'All games' : 'Lobby'}
      </Link>
      <section className="game-layout">
        <div>
          <p className="kicker">
            {isGuessGame ? `Phase: ${room.phase}` : 'How to play'}
          </p>
          <h1>{game.title}</h1>
          {isGuessGame ? null : <p className="lede">{game.description}</p>}

          {!isGuessGame ? (
            <>
              <ol className="steps">
                {game.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {supported ? (
                room.phase === 'LOBBY' && isHost ? (
                  <div className="form-actions">
                    <Button onClick={() => runAction(startGame)} disabled={loading}>
                      {loading ? 'Starting…' : 'Start confession round'}
                    </Button>
                    <Button to="/lobby" variant="ghost">
                      Open lobby
                    </Button>
                  </div>
                ) : (
                  <div className="ready-panel" role="status">
                    <p>Waiting for the host to start the confession round.</p>
                    <Button to="/lobby" variant="ghost">
                      Open lobby
                    </Button>
                  </div>
                )
              ) : (
                <div className="ready-panel" role="status">
                  <p>
                    {gameId === SUPPORTED_GAME_ID
                      ? 'This room is set up for a different game. The host can switch games between rounds.'
                      : 'This game is not connected to the backend yet.'}
                  </p>
                  <Button to="/lobby" variant="ghost">
                    Open lobby
                  </Button>
                </div>
              )}
            </>
          ) : null}

          {isGuessGame && room.phase === 'SUBMIT' ? (
            <section className="ready-panel">
              <p className="lede">Submit a true story without sharing its author yet.</p>
              <p className="note">
                {room.players.length} players · {room.confessionCount} confessions submitted
              </p>
              <p className="note">
                Players: {room.players.map((player) => player.name).join(', ')}
              </p>
              {hasSubmittedConfession ? (
                <p role="status">Your confession was submitted. Waiting for the next phase.</p>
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
                <div className="form-actions">
                  <Button onClick={() => runAction(startVoting)} disabled={loading}>
                    {loading ? 'Starting voting…' : 'Start voting'}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          {isGuessGame && room.phase === 'VOTE' ? (
            <section className="ready-panel">
              <p className="lede">Read each story and choose who you think wrote it.</p>
              {room.voteEndsAt !== null ? (
                <p className="note" role="timer">
                  {votingClosed
                    ? 'Voting has closed.'
                    : `Time left: ${formatTimeLeft(room.voteEndsAt - now)}`}
                </p>
              ) : null}
              {hasSubmittedGuesses ? (
                <p role="status">Your guesses were submitted. Waiting for the reveal.</p>
              ) : votingClosed ? null : (
                <form onSubmit={onSubmitGuesses}>
                  {room.confessions.map((confession, index) => (
                    <div className="field" key={confession.id}>
                      <label htmlFor={`guess-${confession.id}`}>
                        Confession {index + 1}: {confession.text}
                      </label>
                      {isMine(confession) ? (
                        <p className="note">This one is yours.</p>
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
                <div className="form-actions">
                  <Button onClick={() => runAction(revealAndScore)} disabled={loading}>
                    {loading ? 'Revealing…' : 'Reveal and score'}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          {isGuessGame && room.phase === 'REVEAL' ? (
            <section className="ready-panel">
              <h2>Confessions revealed</h2>
              {room.confessions.map((confession) => (
                <article className="ready-panel" key={confession.id}>
                  <p>{confession.text}</p>
                  <p><strong>Written by:</strong> {confession.author || nameOf(confession.authorId)}</p>
                  <ul>
                    {Object.entries(room.guesses ?? {}).map(([voterId, voterGuesses]) => (
                      <li key={voterId}>
                        {nameOf(voterId)} guessed{' '}
                        {voterGuesses[confession.id] ? nameOf(voterGuesses[confession.id]) : 'no one'}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
              <h2>Scores</h2>
              <ul>
                {room.players.map((player) => (
                  <li key={player.playerId}>
                    {player.name}: {player.score} points
                  </li>
                ))}
              </ul>
              {isHost ? (
                <div className="form-actions">
                  <Button onClick={onPlayAgain} disabled={loading}>
                    {loading ? 'Resetting…' : 'Play again'}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {syncError ? <p className="note" role="status">{syncError}</p> : null}
        </div>
        <Picture src={art} alt={game.alt} />
      </section>
    </Shell>
  )
}
