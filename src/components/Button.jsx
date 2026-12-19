import { Link } from 'react-router-dom'

export default function Button({
  children,
  to,
  type = 'button',
  variant = 'primary',
  disabled = false,
  onClick,
}) {
  const className = variant === 'primary' ? 'btn' : `btn btn-${variant}`

  if (to) {
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    )
  }

  return (
    <button type={type} className={className} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}
