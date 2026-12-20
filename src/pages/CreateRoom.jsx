import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import Shell from '../components/Shell.jsx'
import TextField from '../components/TextField.jsx'
import { useGame } from '../hooks/useGame.js'

export default function CreateRoom() {
  const navigate = useNavigate()
  const { createRoom } = useGame()
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.title = 'Create a room — Together'
  }, [])

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await createRoom(nickname)
      navigate('/games')
    } catch (err) {
      setError(err.message || 'Could not create a room.')
    } finally {
      setLoading(false)
    }
  }

  const typed = nickname.trim()

  return (
    <Shell>
      <section className="form-screen">
        <div className="panel form-card">
          <p className="pixel-label">Create a room</p>
          <h1>What should we call you?</h1>
          <p className="lede">
            You will host this table. Share the room code with everyone you want to invite.
          </p>
          <form onSubmit={onSubmit} noValidate>
            <TextField
              id="nickname"
              label="Nickname"
              value={nickname}
              onChange={setNickname}
              error={error}
              autoComplete="nickname"
              maxLength={18}
              placeholder="Nani, Dev, Asha…"
            />
            <div className="form-actions">
              <Button type="submit" disabled={loading}>
                {loading ? 'Creating room…' : 'Create room'}
              </Button>
              <Button to="/choose" variant="ghost">
                Back
              </Button>
            </div>
          </form>
        </div>
        <div className="form-art" aria-hidden="true">
          <p className="name-plate">
            <span className="hud-key">Host</span> {typed || '???'}
          </p>
          <Bot kind={typed ? 'wave' : 'player'} mood={loading || typed ? 'happy' : 'idle'} host color={0} />
          <div className="landing-floor" />
        </div>
      </section>
    </Shell>
  )
}
