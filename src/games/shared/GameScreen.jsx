import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/Button.jsx'
import Picture from '../../components/Picture.jsx'
import Shell from '../../components/Shell.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'

export default function GameScreen({ gameId, art }) {
  const game = getGameById(gameId)
  const { isHost } = useGame()
  const [started, setStarted] = useState(false)
  const backTo = isHost ? '/games' : '/lobby'

  useEffect(() => {
    document.title = `${game?.title ?? 'Game'} — Together`
  }, [game])

  if (!game) {
    return null
  }

  return (
    <Shell>
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={16} aria-hidden="true" />
        {isHost ? 'All games' : 'Lobby'}
      </Link>
      <section className="game-layout">
        <div>
          <p className="kicker">How to play</p>
          <h1>{game.title}</h1>
          <p className="lede">{game.description}</p>
          <ol className="steps">
            {game.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="form-actions">
            <Button onClick={() => setStarted(true)}>
              {started ? 'Ready' : 'Continue'}
            </Button>
            <Button to="/lobby" variant="ghost">
              Open lobby
            </Button>
          </div>
          {started ? (
            <div className="ready-panel" role="status">
              <h2>The places are set.</h2>
              <p>
                This is where the round will begin. Scoring, turns, and answers are not built yet,
                and nothing here is shared with other players.
              </p>
            </div>
          ) : null}
        </div>
        <Picture src={art} alt={game.alt} />
      </section>
    </Shell>
  )
}
