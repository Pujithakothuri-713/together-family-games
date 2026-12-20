import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Play, Users } from 'lucide-react'
import Bot from '../components/Bot.jsx'
import LoadingScreen from '../components/LoadingScreen.jsx'
import RoomCode from '../components/RoomCode.jsx'
import Shell from '../components/Shell.jsx'
import { GAMES } from '../data/games.js'
import { useGame } from '../hooks/useGame.js'

/** Look of each game card: mascot, colours and a player-count hint. */
const CARD = {
  'guess-who-did-it': { mascot: 'detective', color: 5, theme: 'mustard', players: '3+ players' },
  'who-knows-me-better': { mascot: 'quiz', color: 1, theme: 'teal', players: '2+ players' },
  'who-is-that': { mascot: 'camera', color: 3, theme: 'peach', players: '2+ players' },
  imposter: { mascot: 'imposter', color: 6, theme: 'coral', players: '3+ players' },
}

export default function GameSelect() {
  const navigate = useNavigate()
  const { inRoom, restoring, isHost, room, selectGame } = useGame()
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Pick a game — Together'
  }, [])

  if (restoring) {
    return <LoadingScreen label="Finding your seat" />
  }

  if (!inRoom) {
    return <Navigate to="/create" replace />
  }

  if (!isHost) {
    return <Navigate to="/lobby" replace />
  }

  async function choose(gameId) {
    setError('')
    setPending(gameId)
    try {
      // Tells the backend which game the room is playing, so every player follows it.
      await selectGame(gameId)
      navigate(`/play/${gameId}`)
    } catch (err) {
      setError(err.message || 'Could not select that game.')
    } finally {
      setPending(null)
    }
  }

  return (
    <Shell>
      <section className="select">
        <header className="select-head">
          <div>
            <p className="pixel-label">Host · Choose your game</p>
            <h1>Pick a game for everyone!</h1>
            <p className="lede">Pick one and everyone at the table follows along.</p>
          </div>
          <RoomCode code={room.code} compact />
        </header>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="game-grid">
          {GAMES.map((game, index) => {
            const look = CARD[game.id]
            const current = room.selectedGameId === game.id
            return (
              <article
                key={game.id}
                className={`game-card game-card--${look.theme}${current ? ' is-current' : ''}`}
                style={{ '--i': index }}
              >
                <div className="game-card-art">
                  <Bot kind={look.mascot} color={look.color} delay={index * 0.5} />
                </div>
                <div className="game-card-copy">
                  <p className="game-card-num">
                    0{index + 1}
                    {current ? <span className="badge badge--host">Current</span> : null}
                  </p>
                  <h2>{game.title}</h2>
                  <p className="game-card-desc">{game.description}</p>
                  <div className="game-card-foot">
                    <span className="chip">
                      <Users size={13} aria-hidden="true" /> {look.players}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => choose(game.id)}
                      disabled={pending !== null}
                    >
                      <Play size={14} aria-hidden="true" />
                      {pending === game.id ? 'Selecting…' : 'Select'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </Shell>
  )
}
