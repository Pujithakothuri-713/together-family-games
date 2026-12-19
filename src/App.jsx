import { Navigate, Route, Routes } from 'react-router-dom'
import Introduction from './pages/Introduction.jsx'
import Choose from './pages/Choose.jsx'
import CreateRoom from './pages/CreateRoom.jsx'
import JoinRoom from './pages/JoinRoom.jsx'
import GameSelect from './pages/GameSelect.jsx'
import Lobby from './pages/Lobby.jsx'
import GamePlay from './pages/GamePlay.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Introduction />} />
      <Route path="/choose" element={<Choose />} />
      <Route path="/create" element={<CreateRoom />} />
      <Route path="/games" element={<GameSelect />} />
      <Route path="/join" element={<JoinRoom />} />
      <Route path="/lobby" element={<Lobby />} />
      <Route path="/play/:gameId" element={<GamePlay />} />
      <Route path="/play" element={<Navigate to="/games" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
