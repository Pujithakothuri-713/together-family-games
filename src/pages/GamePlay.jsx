import { Navigate, useParams } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen.jsx'
import { useGame } from '../context/GameContext.jsx'
import { GAME_SCREENS } from '../games/index.js'
import { getGameById } from '../data/games.js'

export default function GamePlay() {
  const { gameId } = useParams()
  const { inRoom, restoring } = useGame()
  const game = getGameById(gameId)
  const Screen = GAME_SCREENS[gameId]

  // After a reload, wait for the saved seat to load before deciding to redirect.
  if (restoring) {
    return <LoadingScreen label="Loading the game" />
  }

  if (!inRoom) {
    return <Navigate to="/choose" replace />
  }

  if (!game || !Screen) {
    return <Navigate to="/games" replace />
  }

  return <Screen />
}
