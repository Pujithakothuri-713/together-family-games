import { useEffect } from 'react'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import Wordmark from '../components/Wordmark.jsx'
import introArt from '../assets/illustrations/intro.svg'

export default function Introduction() {
  useEffect(() => {
    document.title = 'Together'
  }, [])

  return (
    <div className="shell">
      <section className="intro">
        <div>
          <Wordmark />
          <h1>Pull up a chair.</h1>
          <p className="lede">
            Together brings families to the same table through a few small multiplayer games,
            played in one private room.
          </p>
          <Button to="/choose">Let&apos;s Get Started</Button>
        </div>
        <Picture
          src={introArt}
          alt="Line drawing of a family at a table: a person in a mustard chair, a laptop of cards, hanging lamps, and a cabinet of books"
        />
      </section>
    </div>
  )
}
