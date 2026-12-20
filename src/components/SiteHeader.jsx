import { NavLink } from 'react-router-dom'
import { useGame } from '../hooks/useGame.js'
import Wordmark from './Wordmark.jsx'

export default function SiteHeader() {
  const { inRoom, isHost, room, nickname } = useGame()

  return (
    <header className="site-header">
      <Wordmark />
      <nav className="header-links" aria-label="Room">
        {inRoom ? (
          <span className="hud-chip" title="Room code">
            <span className="hud-key">Room</span> {room.code}
          </span>
        ) : null}
        {inRoom && nickname ? (
          <span className="hud-chip hud-chip--player" title="You">
            <span className="hud-key">1UP</span> {nickname}
          </span>
        ) : null}
        {inRoom && isHost ? <NavLink className="nav-pill" to="/games">Games</NavLink> : null}
        {inRoom ? <NavLink className="nav-pill" to="/lobby">Lobby</NavLink> : null}
        {!inRoom ? <NavLink className="nav-pill" to="/choose">Play</NavLink> : null}
      </nav>
    </header>
  )
}
