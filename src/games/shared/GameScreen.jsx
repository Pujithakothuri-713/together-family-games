import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/Button.jsx'
import Picture from '../../components/Picture.jsx'
import Shell from '../../components/Shell.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'

const SUPPORTED_GAME_ID = 'guess-who-did-it'

export default function GameScreen({ gameId, art }) {
  const game = getGameById(gameId)
  const {
    isHost,
    room,
    startGame,
    submitConfession,
    startVoting,
    submitGuesses,
    revealAndScore,
  } = useGame()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confessionText, setConfessionText] = useState('')
  const [guesses, setGuesses] = useState({})
  const [hasSubmittedConfession, setHasSubmittedConfession] = useState(false)
  const [hasSubmittedGuesses, setHasSubmittedGuesses] = useState(false)
  const supported = gameId === SUPPORTED_GAME_ID
  const backTo = isHost ? '/games' : '/lobby'

  useEffect(() => {
    document.title = `${game?.title ?? 'Game'} — Together`
  }, [game])

  if (!game) {
    return null
  }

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
      setHasSubmittedConfession(true)
    })
  }

  async function onSubmitGuesses(event) {
    event.preventDefault()
    const selectedGuesses = Object.fromEntries(
      Object.entries(guesses).filter(([, playerName]) => playerName),
    )
    if (Object.keys(selectedGuesses).length === 0) {
      setError('Choose a player for at least one confession.')
      return
    }

    await runAction(async () => {
      await submitGuesses(selectedGuesses)
      setGuesses({})
      setHasSubmittedGuesses(true)
    })
  }

  const isGuessGame = supported && room.phase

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
                  <p>This game is not connected to the backend yet.</p>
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
              {hasSubmittedGuesses ? (
                <p role="status">Your guesses were submitted. Waiting for the reveal.</p>
              ) : (
                <form onSubmit={onSubmitGuesses}>
                  {room.confessions.map((confession) => (
                    <div className="field" key={confession.id}>
                      <label htmlFor={`guess-${confession.id}`}>
                        Confession {confession.id}: {confession.text}
                      </label>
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
                        {room.players.map((player) => (
                          <option key={player.name} value={player.name}>
                            {player.name}
                          </option>
                        ))}
                      </select>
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
                  <p><strong>Written by:</strong> {confession.author}</p>
                  <ul>
                    {Object.entries(room.guesses ?? {}).map(([playerName, playerGuesses]) => (
                      <li key={playerName}>
                        {playerName} guessed {playerGuesses[confession.id] ?? 'no one'}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
              <h2>Scores</h2>
              <ul>
                {room.players.map((player) => (
                  <li key={player.name}>
                    {player.name}: {player.score} points
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {error ? <p className="form-error" role="alert">{error}</p> : null}
        </div>
        <Picture src={art} alt={game.alt} />
      </section>
    </Shell>
  )
}
