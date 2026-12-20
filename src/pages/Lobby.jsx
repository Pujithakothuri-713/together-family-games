import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { LogOut, Play, RefreshCw } from 'lucide-react'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import LoadingScreen from '../components/LoadingScreen.jsx'
import RoomCode from '../components/RoomCode.jsx'
import Shell from '../components/Shell.jsx'
import { getGameById } from '../data/games.js'
import { useGame } from '../hooks/useGame.js'

export default function Lobby() {
  const navigate = useNavigate()
  const { inRoom, restoring, isHost, room, playerId, syncError, refreshRoom, leaveRoom } = useGame()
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
      navigate(`/play/${room.selectedGameId ?? 'guess-who-did-it'}`)
    }
  }, [room.phase, room.selectedGameId, navigate])

  if (restoring) {
    return <LoadingScreen label="Finding your seat" />
  }

  if (!inRoom) {
    return <Navigate to="/choose" replace />
  }

  const selected = getGameById(room.selectedGameId)
  const inLobby = room.phase === 'LOBBY'
  // Always show one empty chair so it is clear more people can join.
  const emptySeats = inLobby ? Math.max(1, 4 - room.players.length) : 0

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
      <section className="lobby">
        <div className="panel lobby-info">
          <p className="pixel-label">{isHost ? 'You are hosting' : 'You joined'}</p>
          <h1>{inLobby ? 'The table is open.' : 'The game is underway.'}</h1>
          <RoomCode code={room.code} />
          <div className="chip-row">
            <span className="chip">
              {room.players.length} {room.players.length === 1 ? 'player' : 'players'}
            </span>
            {inLobby ? <span className="chip">Host: {room.hostName}</span> : null}
            <span className="chip chip--accent">
              {selected ? selected.title : 'No game picked yet'}
            </span>
            {room.phase === 'SUBMIT' ? (
              <span className="chip">{room.confessionCount} confessions in</span>
            ) : null}
            <span className="chip chip--phase">{room.phase}</span>
          </div>
          <p className="note">
            <span className="live-dot" aria-hidden="true" /> Room details update automatically.
          </p>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {syncError ? <p className="note" role="status">{syncError}</p> : null}
          <div className="form-actions">
            {isHost ? (
              <Button onClick={openGame}>
                <Play size={16} aria-hidden="true" />
                {room.selectedGameId ? 'Open selected game' : 'Pick a game'}
              </Button>
            ) : null}
            {!inLobby && room.phase && selected ? (
              <Button to={`/play/${selected.id}`} variant="teal">
                Open {selected.title}
              </Button>
            ) : null}
            {selected && inLobby && !isHost ? (
              <Button to={`/play/${selected.id}`} variant="ghost">
                Read the rules
              </Button>
            ) : null}
            <Button onClick={refresh} disabled={refreshing} variant="ghost" size="sm">
              <RefreshCw size={14} aria-hidden="true" />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
            <Button variant="coral" onClick={leave} size="sm">
              <LogOut size={14} aria-hidden="true" />
              Leave room
            </Button>
          </div>
        </div>

        <div className="panel lobby-stage">
          <p className="pixel-label">Players at the table</p>
          <ul className="crew-grid">
            {room.players.map((player, index) => {
              const me = player.playerId === playerId
              const host = player.playerId === room.hostId
              return (
                <li key={player.id} className={me ? 'crew-seat is-me' : 'crew-seat'} style={{ '--i': index }}>
                  <Bot kind="player" color={index} host={host} delay={index * 0.45} mood={me ? 'happy' : 'idle'} />
                  <span className="seat-name">{player.nickname}</span>
                  <span className="seat-tags">
                    {me ? <span className="badge">You</span> : null}
                    {host ? <span className="badge badge--host">Host</span> : null}
                    {room.phase === 'REVEAL' ? <span className="badge badge--score">{player.score} pts</span> : null}
                  </span>
                </li>
              )
            })}
            {Array.from({ length: emptySeats }, (_, index) => (
              <li key={`empty-${index}`} className="crew-seat crew-seat--empty" aria-hidden="true">
                <span className="empty-chair">?</span>
                <span className="seat-name">Waiting…</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Shell>
  )
}
