import Bot from './Bot.jsx'

/** Shown while a saved seat is being restored after a reload. */
export default function LoadingScreen({ label = 'Loading' }) {
  return (
    <div className="loading-screen" role="status">
      <Bot kind="player" mood="think" size={110} />
      <p className="pixel-label">
        {label}
        <span className="dots" aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  )
}
