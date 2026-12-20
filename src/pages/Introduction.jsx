import { useEffect, useState } from 'react'
import { DoorOpen, Sparkles } from 'lucide-react'
import Backdrop, { Present, Tree } from '../components/Backdrop.jsx'
import Bot from '../components/Bot.jsx'
import Button from '../components/Button.jsx'
import Wordmark from '../components/Wordmark.jsx'

const GREETINGS = ['Hi! Pull up a chair.', 'Ready, family?', 'Ho ho ho! Game night!', 'Bring the cocoa!']

export default function Introduction() {
  const [cheer, setCheer] = useState(false)
  const [greeting, setGreeting] = useState(0)

  useEffect(() => {
    document.title = 'Together'
  }, [])

  // Tap the mascot: it hops and says something new.
  function poke() {
    setCheer(true)
    setGreeting((g) => (g + 1) % GREETINGS.length)
    window.setTimeout(() => setCheer(false), 1200)
  }

  return (
    <div className="shell shell--landing">
      <Backdrop />
      <section className="landing">
        <div className="landing-copy">
          <p className="pixel-label landing-kicker">
            <Sparkles size={14} aria-hidden="true" /> Holiday game night · 4 games · 1 room
          </p>
          <Wordmark size="lg" />
          <h1 className="landing-title">Pull up a chair.</h1>
          <p className="lede">
            Together brings the whole family to one private room for quick party games. Make a
            room, share the code, and play from any phone or laptop.
          </p>
          <div className="landing-actions">
            <Button to="/create" size="lg">
              <Sparkles size={18} aria-hidden="true" /> Create a room
            </Button>
            <Button to="/join" size="lg" variant="teal">
              <DoorOpen size={18} aria-hidden="true" /> Join a room
            </Button>
          </div>
          <p className="press-start" aria-hidden="true">★ Press start ★</p>
        </div>

        <div className="landing-art">
          <p className="speech" aria-live="polite">{GREETINGS[greeting]}</p>
          <div className="landing-crew" aria-hidden="true">
            <Bot kind="detective" color={5} size={92} delay={0.4} className="crew crew--1" />
            <Bot kind="quiz" color={1} size={92} delay={0.9} className="crew crew--2" />
            <Bot kind="camera" color={3} size={92} delay={1.4} className="crew crew--3" />
            <Bot kind="imposter" color={6} size={92} delay={1.9} className="crew crew--4" />
          </div>
          <Bot
            kind="wave"
            mood={cheer ? 'happy' : 'idle'}
            color={0}
            className="landing-hero-bot"
            label="Together's reindeer mascot waving hello"
            onClick={poke}
          />
          <span className="landing-tree" aria-hidden="true">
            <Tree />
          </span>
          <span className="landing-gifts" aria-hidden="true">
            <Present />
            <Present />
          </span>
          <div className="landing-floor" aria-hidden="true" />
        </div>
      </section>
    </div>
  )
}
