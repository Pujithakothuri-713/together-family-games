import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import Shell from '../components/Shell.jsx'
import TextField from '../components/TextField.jsx'
import { useGame } from '../hooks/useGame.js'
import { validateNickname, validateRoomCode } from '../utils/validation.js'
import joinArt from '../assets/illustrations/join.svg'

export default function JoinRoom() {
  const navigate = useNavigate()
  const { joinMockRoom } = useGame()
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
      await joinMockRoom(code, nickname)
      navigate('/lobby')
    } catch (err) {
      setFormError(err.message || 'Could not join that room.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Shell>
      <section className="form-layout">
        <div>
          <p className="kicker">Join a room</p>
          <h1>Take the empty chair.</h1>
          <p className="lede">
            Enter the code from your host and the name you want at the table. Any well-formed code
            is accepted in this demo. Nothing is joined on a server.
          </p>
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
              <Button type="submit" disabled={loading}>
                {loading ? 'Joining…' : 'Join room'}
              </Button>
              <Button to="/choose" variant="ghost">
                Back
              </Button>
            </div>
          </form>
        </div>
        <Picture src={joinArt} alt="A person holding a room-code card under a mustard lamp" />
      </section>
    </Shell>
  )
}
