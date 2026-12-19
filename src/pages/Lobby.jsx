import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import PlayerFigure from '../components/PlayerFigure.jsx'
import RoomCode from '../components/RoomCode.jsx'
import Shell from '../components/Shell.jsx'
import { getGameById } from '../data/games.js'
import { useGame } from '../hooks/useGame.js'
import lobbyArt from '../assets/illustrations/lobby.svg'

/** The only game the backend supports so far; the room does not record which game was picked. */
const BACKEND_GAME_ID = 'guess-who-did-it'

export default function Lobby() {
  const navigate = useNavigate()
  const { inRoom, restoring, isHost, room, nickname, syncError, refreshRoom, leaveRoom } =
    useGame()
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const previousPhase = useRef(room.phase)

  useEffect(() => {
    document.title = 'Lobby — Together'
  }, [])

  // When polling shows the host has started the round, take everyone to the game screen.
  // Only the LOBBY → round transition redirects, so returning to the lobby mid-game still works.
  useEffect(() => {
    const before = previousPhase.current
    previousPhase.current = room.phase
    if (before === 'LOBBY' && room.phase && room.phase !== 'LOBBY') {
      navigate(`/play/${BACKEND_GAME_ID}`)
    }
  }, [room.phase, navigate])

  if (restoring) {
    return null
  }

  if (!inRoom) {
    return <Navigate to="/choose" replace />
  }

  const selected = getGameById(room.selectedGameId)

  function openGame() {
    if (!room.selectedGameId) {
      navigate('/games')
      return
    }
    navigate(`/play/${room.selectedGameId}`)
  }

  async function refresh() {
    setError('')
    setRefreshing(true)
    try {
      await refreshRoom()
    } catch (err) {
      setError(err.message || 'Could not retrieve room information.')
    } finally {
      setRefreshing(false)
    }
  }

  function leave() {
    leaveRoom()
    navigate('/')
  }

  return (
    <Shell>
      <section className="lobby-layout">
        <div>
          <p className="kicker">{isHost ? 'You are hosting' : 'You joined'}</p>
          <h1>{room.phase === 'LOBBY' ? 'The table is open.' : 'The game is underway.'}</h1>
          <RoomCode code={room.code} />
          <div className="status-row">
            <span>
              {room.players.length} {room.players.length === 1 ? 'player' : 'players'}
            </span>
            {room.phase === 'LOBBY' ? (
              <>
                <span>Host: {room.hostName}</span>
                <span>{selected ? `Game: ${selected.title}` : 'No game picked yet'}</span>
              </>
            ) : null}
            {room.phase === 'SUBMIT' ? (
              <span>{room.confessionCount} confessions submitted</span>
            ) : null}
            <span>Phase: {room.phase}</span>
          </div>
          <p className="note">
            Room details update automatically from the game server.
          </p>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {syncError ? <p className="note" role="status">{syncError}</p> : null}
          <ul className="player-list">
            {room.players.map((player, index) => (
              <li key={player.id}>
                <PlayerFigure index={index} />
                <span className="player-name">{player.nickname}</span>
                <span className="tag">
                  {player.nickname.toLocaleLowerCase() === nickname.toLocaleLowerCase() ? 'You' : ''}
                  {room.phase === 'LOBBY' &&
                  player.nickname.toLocaleLowerCase() === room.hostName.toLocaleLowerCase()
                    ? ' · Host'
                    : ''}
                  {room.phase === 'REVEAL' ? ` · ${player.score} points` : ''}
                </span>
              </li>
            ))}
          </ul>
          <div className="form-actions lobby-actions">
            {isHost ? (
              <Button onClick={openGame}>
                {room.selectedGameId ? 'Open selected game' : 'Pick a game'}
              </Button>
            ) : null}
            {room.phase !== 'LOBBY' && room.phase ? (
              <Button to={`/play/${BACKEND_GAME_ID}`} variant="ghost">
                Open Guess Who Did It?
              </Button>
            ) : null}
            {selected ? (
              <Button to={`/play/${selected.id}`} variant="ghost">
                Read the rules
              </Button>
            ) : null}
            <Button onClick={refresh} disabled={refreshing} variant="ghost">
              {refreshing ? 'Refreshing…' : 'Refresh room'}
            </Button>
            <Button variant="teal" onClick={leave}>
              Leave room
            </Button>
          </div>
        </div>
        <Picture src={lobbyArt} alt="Four line-drawn people waiting around a dark table under two mustard lamps" />
      </section>
    </Shell>
  )
}
