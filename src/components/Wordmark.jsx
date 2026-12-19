import { Link } from 'react-router-dom'

export default function Wordmark({ to = '/' }) {
  return (
    <Link to={to} className="wordmark">
      together
      <span aria-hidden="true" />
    </Link>
  )
}
