import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import PlayerFigure from '../components/PlayerFigure.jsx'
import RoomCode from '../components/RoomCode.jsx'
import Shell from '../components/Shell.jsx'
import { getGameById } from '../data/games.js'
import { useGame } from '../hooks/useGame.js'
import lobbyArt from '../assets/illustrations/lobby.svg'

export default function Lobby() {
  const navigate = useNavigate()
  const { inRoom, isHost, room, nickname, leaveRoom } = useGame()

  useEffect(() => {
    document.title = 'Lobby — Together'
  }, [])

  if (!inRoom) {
    return <Navigate to="/choose" replace />
  }

  const selected = getGameById(room.selectedGameId)

  function startGame() {
    if (!room.selectedGameId) {
      navigate('/games')
      return
    }
    navigate(`/play/${room.selectedGameId}`)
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
          <h1>The table is open.</h1>
          <RoomCode code={room.code} />
          <div className="status-row">
            <span>
              {room.players.length} {room.players.length === 1 ? 'player' : 'players'}
            </span>
            <span>{selected ? `Game: ${selected.title}` : 'No game picked yet'}</span>
            <span>Waiting for everyone to settle in</span>
          </div>
          <p className="note">
            These players are sample seats on this device, plus {nickname}. Leaving or starting
            does not reach other phones.
          </p>
          <ul className="player-list">
            {room.players.map((player, index) => (
              <li key={player.id}>
                <PlayerFigure index={index} />
                <span className="player-name">{player.nickname}</span>
                <span className="tag">
                  {player.isYou ? 'You' : ''}
                  {player.isYou && player.isHost ? ' · ' : ''}
                  {player.isHost ? 'Host' : ''}
                </span>
              </li>
            ))}
          </ul>
          <div className="form-actions lobby-actions">
            {isHost ? (
              <Button onClick={startGame}>
                {room.selectedGameId ? 'Start game' : 'Pick a game'}
              </Button>
            ) : null}
            {selected ? (
              <Button to={`/play/${selected.id}`} variant="ghost">
                Read the rules
              </Button>
            ) : null}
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
