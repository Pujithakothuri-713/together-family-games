import { Link } from 'react-router-dom'

/** Chunky arcade button. variant: primary | teal | coral | ghost; size: md | lg | sm. */
export default function Button({
  children,
  to,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled = false,
  onClick,
}) {
  const className = ['btn', variant === 'primary' ? '' : `btn-${variant}`, size === 'md' ? '' : `btn-${size}`]
    .filter(Boolean)
    .join(' ')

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
