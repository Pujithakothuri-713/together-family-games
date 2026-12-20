import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import Shell from '../components/Shell.jsx'
import TextField from '../components/TextField.jsx'
import { useGame } from '../hooks/useGame.js'
import { validateNickname, validateRoomCode } from '../utils/validation.js'

export default function JoinRoom() {
  const navigate = useNavigate()
  const { joinRoom } = useGame()
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [errors, setErrors] = useState({ code: '', nickname: '' })
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.title = 'Join a room — Together'
  }, [])

  async function onSubmit(event) {
    event.preventDefault()
    const nextErrors = {
      code: validateRoomCode(code),
      nickname: validateNickname(nickname),
    }
    setErrors(nextErrors)
    setFormError('')
    if (nextErrors.code || nextErrors.nickname) {
      return
    }

    setLoading(true)
    try {
      await joinRoom(code, nickname)
      navigate('/lobby')
    } catch (err) {
      setFormError(err.message || 'Could not join that room.')
    } finally {
      setLoading(false)
    }
  }

  const codeReady = code.trim().length >= 4
  const mood = formError ? 'sad' : codeReady ? 'happy' : 'idle'

  return (
    <Shell>
      <section className="form-screen">
        <div className="panel form-card">
          <p className="pixel-label">Join a room</p>
          <h1>Take the empty chair.</h1>
          <p className="lede">Enter the code from your host and the name you want at the table.</p>
          <form onSubmit={onSubmit} noValidate>
            <TextField
              id="room-code"
              label="Room code"
              value={code}
              onChange={(value) => setCode(value.toUpperCase())}
              error={errors.code}
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={8}
              placeholder="FAMLY7"
              className="code-input"
            />
            <TextField
              id="join-nickname"
              label="Nickname"
              value={nickname}
              onChange={setNickname}
              error={errors.nickname}
              autoComplete="nickname"
              maxLength={18}
              placeholder="Your name"
            />
            {formError ? (
              <p className="form-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div className="form-actions">
              <Button type="submit" variant="teal" disabled={loading}>
                {loading ? 'Joining…' : 'Join room'}
              </Button>
              <Button to="/choose" variant="ghost">
                Back
              </Button>
            </div>
          </form>
        </div>
        <div className="form-art" aria-hidden="true">
          <p className="name-plate">
            <span className="hud-key">Room</span> {code.trim() || '____'}
          </p>
          <Bot kind="player" mood={mood} color={1} />
          <div className="landing-floor" />
        </div>
      </section>
    </Shell>
  )
}
