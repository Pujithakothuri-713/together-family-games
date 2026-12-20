import { useEffect } from 'react'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import Shell from '../components/Shell.jsx'

export default function Choose() {
  useEffect(() => {
    document.title = 'How would you like to play? — Together'
  }, [])

  return (
    <Shell>
      <section className="choose">
        <header className="page-head">
          <p className="pixel-label">Select mode</p>
          <h1>How would you like to play?</h1>
        </header>
        <div className="choose-grid">
          <article className="choice-card choice-card--mustard">
            <Bot kind="wave" color={0} size={130} />
            <div>
              <h2>Create a room</h2>
              <p>Host the table, pick the game, and share a short code with the family.</p>
              <Button to="/create" size="lg">Create a room</Button>
            </div>
          </article>
          <article className="choice-card choice-card--teal">
            <Bot kind="player" mood="happy" color={1} size={130} delay={0.6} />
            <div>
              <h2>Join a room</h2>
              <p>Someone already saved you a seat. Bring the code and a nickname.</p>
              <Button to="/join" size="lg" variant="teal">Join a room</Button>
            </div>
          </article>
        </div>
      </section>
    </Shell>
  )
}
