import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Bot from './Bot.jsx'
import Shell from './Shell.jsx'

/**
 * Shared full-screen layout for every game: a side "stage" with the game's mascot,
 * title and phase track, and a main panel that scrolls on its own when content is long.
 *
 * phases: [{ key: 'LOBBY', label: 'Ready' }, …]; phase: the current backend phase.
 */
export default function GameStage({
  game,
  mascot = 'player',
  mascotColor = 0,
  mood = 'idle',
  theme = 'mustard',
  phases = [],
  phase,
  backTo,
  backLabel,
  children,
}) {
  const current = phases.findIndex((step) => step.key === phase)

  return (
    <Shell>
      <div className={`stage stage--${theme}`}>
        <aside className="stage-side">
          <Link className="back-link" to={backTo}>
            <ArrowLeft size={16} aria-hidden="true" />
            {backLabel}
          </Link>
          <div className="stage-mascot">
            <Bot kind={mascot} mood={mood} color={mascotColor} />
          </div>
          <div className="stage-title">
            <p className="kicker">{current > 0 ? `Round in play` : 'How to play'}</p>
            <h1>{game.title}</h1>
          </div>
          {phases.length ? (
            <ol className="phase-track" aria-label="Game progress">
              {phases.map((step, index) => (
                <li
                  key={step.key}
                  className={index < current ? 'is-done' : index === current ? 'is-now' : ''}
                  aria-current={index === current ? 'step' : undefined}
                >
                  <span className="phase-pip" aria-hidden="true">
                    {index < current ? '✓' : index + 1}
                  </span>
                  <span className="phase-label">{step.label}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </aside>
        <section className="stage-main panel" key={phase}>
          {children}
        </section>
      </div>
    </Shell>
  )
}
