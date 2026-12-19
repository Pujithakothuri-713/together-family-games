const VARIANTS = ['mustard', 'teal', 'ink', 'plain']

export default function PlayerFigure({ index = 0 }) {
  const variant = VARIANTS[index % VARIANTS.length]
  const hair = variant === 'teal' ? '#163E3B' : '#1c1c1c'
  const accent = variant === 'teal' ? '#163E3B' : '#E3B505'

  return (
    <svg className="figure-mini" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="18" r="8" fill="#fff" stroke="#1c1c1c" strokeWidth="1.4" />
      <path d="M24 14c1-8 15-8 16 0" fill={hair} />
      <circle cx="35" cy="18" r="1" fill="#1c1c1c" />
      <path d="M24 28h16l3 18H21l3-18z" fill="#fff" stroke="#1c1c1c" strokeWidth="1.4" />
      <path d="M30 31h6l1 6h-8z" fill={accent} />
      {variant === 'mustard' ? (
        <path d="M16 36c-6 1-8 8-6 14h5c0-5 2-8 6-9" fill="#E3B505" stroke="#1c1c1c" strokeWidth="1" />
      ) : null}
    </svg>
  )
}
