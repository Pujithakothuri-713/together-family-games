import { useEffect } from 'react'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import Shell from '../components/Shell.jsx'
import characterArt from '../assets/illustrations/character.svg'
import hostArt from '../assets/illustrations/choose-host.svg'
import joinArt from '../assets/illustrations/choose-join.svg'

export default function Choose() {
  useEffect(() => {
    document.title = 'How would you like to play? — Together'
  }, [])

  return (
    <Shell>
      <section className="split">
        <Picture
          src={characterArt}
          alt="A smiling person waving, with a mustard scarf and a folded note"
        />
        <div>
          <h1>How would you like to play?</h1>
          <article className="choice">
            <Picture src={hostArt} alt="A table plan with four seats, one of them filled in mustard" />
            <div>
              <h2>Create a room</h2>
              <p>Open a table, pick the game, and share a short code with the family.</p>
              <Button to="/create">Create a room</Button>
            </div>
          </article>
          <article className="choice">
            <Picture src={joinArt} alt="An open doorway beside a card marked with a room code" />
            <div>
              <h2>Join a room</h2>
              <p>Someone already saved you a seat. Bring the code and a nickname.</p>
              <Button to="/join" variant="teal">
                Join a room
              </Button>
            </div>
          </article>
        </div>
      </section>
    </Shell>
  )
}
