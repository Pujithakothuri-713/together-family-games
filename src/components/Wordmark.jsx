import { Link } from 'react-router-dom'

const LETTERS = 'TOGETHER'.split('')

/** Pixel "TOGETHER" logo. size="lg" is the animated landing-page version. */
export default function Wordmark({ to = '/', size = 'sm' }) {
  return (
    <Link to={to} className={`wordmark wordmark--${size}`} aria-label="Together, home">
      {LETTERS.map((letter, index) => (
        <span key={index} className="wm-letter" style={{ '--i': index }} aria-hidden="true">
          {letter}
        </span>
      ))}
      <span className="wm-coin" aria-hidden="true" />
    </Link>
  )
}
