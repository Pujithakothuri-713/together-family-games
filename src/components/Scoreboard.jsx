import CountUp from './CountUp.jsx'

const RANK_COLORS = ['#f2b81d', '#f39a3d', '#e8735a', '#f28fb0', '#3cc2b0', '#8fb7e8', '#9bd36b', '#fff8e7']

function ordinal(n) {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'TH' : ({ 1: 'ST', 2: 'ND', 3: 'RD' }[n % 10] ?? 'TH')
  return `${n}${suffix}`
}

/**
 * Arcade-style high score table.
 * players: [{ playerId, name, score }]; notes: { [playerId]: 'host' | 'you' | … }
 */
export default function Scoreboard({ players, notes = {}, title = 'High scores' }) {
  const ranked = [...players].sort((a, b) => b.score - a.score)

  return (
    <section className="scoreboard" aria-label={title}>
      <h3 className="scoreboard-title">
        <span aria-hidden="true">♛</span> {title} <span aria-hidden="true">♛</span>
      </h3>
      <div className="scoreboard-head" aria-hidden="true">
        <span>Rank</span>
        <span>Name</span>
        <span>Score</span>
      </div>
      <ol className="scoreboard-rows">
        {ranked.map((player, index) => (
          <li
            key={player.playerId}
            style={{ '--rank-color': RANK_COLORS[index % RANK_COLORS.length], animationDelay: `${index * 0.08}s` }}
          >
            <span className="sb-rank">{ordinal(index + 1)}</span>
            <span className="sb-name">
              {player.name}
              {notes[player.playerId] ? <em> · {notes[player.playerId]}</em> : null}
            </span>
            <span className="sb-score">
              <CountUp value={player.score} pad={3} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
