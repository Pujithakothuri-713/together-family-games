import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import RoomCode from '../components/RoomCode.jsx'
import Shell from '../components/Shell.jsx'
import { GAMES } from '../data/games.js'
import { useGame } from '../hooks/useGame.js'
import guessArt from '../assets/illustrations/game-guess.svg'
import knowsArt from '../assets/illustrations/game-knows.svg'
import photoArt from '../assets/illustrations/game-photo.svg'
import imposterArt from '../assets/illustrations/game-imposter.svg'

const ART = {
  'guess-who-did-it': guessArt,
  'who-knows-me-better': knowsArt,
  'who-is-that': photoArt,
  imposter: imposterArt,
}

export default function GameSelect() {
  const navigate = useNavigate()
  const { inRoom, restoring, isHost, room, selectGame } = useGame()

  useEffect(() => {
    document.title = 'Pick a game — Together'
  }, [])

  if (restoring) {
    return null
  }

  if (!inRoom) {
    return <Navigate to="/create" replace />
  }

  if (!isHost) {
    return <Navigate to="/lobby" replace />
  }

  function choose(gameId) {
    selectGame(gameId)
    navigate(`/play/${gameId}`)
  }

  return (
    <Shell>
      <div className="page-intro">
        <p className="kicker">Host</p>
        <h1>Pick a game for everyone!</h1>
        <p className="lede">
          Guess Who Did It? is connected to the room backend. The other games are available to
          preview, but their rounds are not connected yet.
        </p>
        <RoomCode code={room.code} />
      </div>
      {GAMES.map((game, index) => (
        <article className={index % 2 ? 'spread spread-flip' : 'spread'} key={game.id}>
          <Picture src={ART[game.id]} alt={game.alt} />
          <div className="spread-copy">
            <p className="kicker">0{index + 1}</p>
            <h2>{game.title}</h2>
            <p>{game.description}</p>
            <Button onClick={() => choose(game.id)}>Select</Button>
          </div>
        </article>
      ))}
    </Shell>
  )
}
