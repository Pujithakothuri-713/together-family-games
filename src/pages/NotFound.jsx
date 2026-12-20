import { useEffect } from 'react'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import Shell from '../components/Shell.jsx'

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found — Together'
  }, [])

  return (
    <Shell>
      <section className="missing">
        <Bot kind="player" mood="sad" color={6} size={150} />
        <div className="panel missing-card">
          <p className="pixel-label">404 · Game over</p>
          <h1>This chair is empty.</h1>
          <p className="lede">That page is not on the table. Continue?</p>
          <Button to="/">▶ Back home</Button>
        </div>
      </section>
    </Shell>
  )
}
