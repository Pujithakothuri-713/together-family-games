import { useEffect } from 'react'
import Button from '../components/Button.jsx'
import Picture from '../components/Picture.jsx'
import Shell from '../components/Shell.jsx'
import emptyArt from '../assets/illustrations/empty.svg'

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found — Together'
  }, [])

  return (
    <Shell>
      <section className="missing">
        <Picture src={emptyArt} alt="An empty mustard chair under one hanging lamp and a clock" />
        <div>
          <p className="kicker">404</p>
          <h1>This chair is empty.</h1>
          <p className="lede">That page is not on the table. Head back to the front door.</p>
          <Button to="/">Back home</Button>
        </div>
      </section>
    </Shell>
  )
}
