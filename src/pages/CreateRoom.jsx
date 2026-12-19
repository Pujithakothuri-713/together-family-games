import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import Shell from '../components/Shell.jsx'
import TextField from '../components/TextField.jsx'
import { useGame } from '../hooks/useGame.js'
import nicknameArt from '../assets/illustrations/nickname.svg'

export default function CreateRoom() {
  const navigate = useNavigate()
  const { createMockRoom } = useGame()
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
      await createMockRoom(nickname)
      navigate('/games')
    } catch (err) {
      setError(err.message || 'Could not create a room.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Shell>
      <section className="form-layout">
        <div>
          <p className="kicker">Create a room</p>
          <h1>What should we call you?</h1>
          <p className="lede">
            You will host this table. The room code is made on this device for now — it is not a
            live multiplayer room yet.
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
        <Picture src={nicknameArt} alt="A folded place card, a teal pen, and a mustard mug" />
      </section>
    </Shell>
  )
}
