import { Navigate, useParams } from 'react-router-dom'
import { useGame } from '../context/GameContext.jsx'
import { GAME_SCREENS } from '../games/index.js'
import { getGameById } from '../data/games.js'

export default function GamePlay() {
  const { gameId } = useParams()
  const { inRoom } = useGame()
  const game = getGameById(gameId)
  const Screen = GAME_SCREENS[gameId]

  if (!inRoom) {
    return <Navigate to="/choose" replace />
  }

  if (!game || !Screen) {
    return <Navigate to="/games" replace />
  }

  return <Screen />
}
