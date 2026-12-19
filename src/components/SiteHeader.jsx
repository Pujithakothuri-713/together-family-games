import { Link } from 'react-router-dom'
import { useGame } from '../hooks/useGame.js'
import Wordmark from './Wordmark.jsx'

export default function SiteHeader() {
  const { inRoom, isHost, room } = useGame()

  return (
    <header className="site-header">
      <Wordmark />
      <nav className="header-links" aria-label="Room">
        {inRoom ? <span>Room {room.code}</span> : null}
        {inRoom && isHost ? <Link to="/games">Games</Link> : null}
        {inRoom ? <Link to="/lobby">Lobby</Link> : null}
        {!inRoom ? <Link to="/choose">Play</Link> : null}
      </nav>
    </header>
  )
}
