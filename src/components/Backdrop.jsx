/**
 * Seasonal decorations behind every page: a fairy-light garland, slow falling snowflakes
 * and a few floating trees, presents, candy canes and bells near the edges.
 * Purely decorative (aria-hidden, pointer-events: none); motion is CSS-only.
 */
const INK = '#3b2416'
const BULBS = 18
const BULB_COLORS = ['#e8735a', '#f2b81d', '#2a9d8f', '#fff8e7']

function Snowflake() {
  return (
    <svg viewBox="0 0 10 10">
      <path d="M4 0h2v10H4zM0 4h10v2H0zM1 1h2v2H1zM7 1h2v2H7zM1 7h2v2H1zM7 7h2v2H7z" fill="currentColor" />
    </svg>
  )
}

export function Tree() {
  return (
    <svg viewBox="0 0 20 25">
      <rect x="8" y="20" width="4" height="4" fill="#7a4a2a" stroke={INK} strokeWidth="1" />
      <path d="M10 3l6 7h-3l5 6h-4l5 5H1l5-5H2l5-6H4z" fill="#2a9d8f" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="8" cy="12" r="1.2" fill="#e8735a" />
      <circle cx="12.5" cy="17" r="1.2" fill="#f2b81d" />
      <circle cx="7" cy="18.5" r="1.2" fill="#fff8e7" />
      <path d="M10 0l1 2h2l-1.6 1.3.6 2.1L10 4.2 8 5.4l.6-2.1L7 2h2z" fill="#f2b81d" stroke={INK} strokeWidth="0.6" />
    </svg>
  )
}

export function Present() {
  return (
    <svg viewBox="0 0 20 20">
      <rect x="2.5" y="8" width="15" height="11" rx="1" fill="#e8735a" stroke={INK} strokeWidth="1.3" />
      <rect x="1.5" y="5" width="17" height="4" rx="1" fill="#f07f66" stroke={INK} strokeWidth="1.3" />
      <rect x="9" y="5" width="2" height="14" fill="#f2b81d" />
      <path d="M10 5C7 1 4 3 6 5M10 5c3-4 6-2 4 0" fill="none" stroke="#f2b81d" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function CandyCane() {
  return (
    <svg viewBox="0 0 16 24">
      <path d="M11 22V8a4 4 0 0 0-8 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M11 22V8a4 4 0 0 0-8 0" fill="none" stroke="#fff8e7" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M11 22V8a4 4 0 0 0-8 0" fill="none" stroke="#e8735a" strokeWidth="3.6" strokeDasharray="2.4 2.4" />
    </svg>
  )
}

function Bell() {
  return (
    <svg viewBox="0 0 20 20">
      <path d="M10 2c4 0 5.5 3.5 5.5 7.5 0 2.5 1.5 3.5 2.5 4.5H2c1-1 2.5-2 2.5-4.5C4.5 5.5 6 2 10 2z" fill="#f2b81d" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="10" cy="16" r="2" fill="#c98d0a" stroke={INK} strokeWidth="1.2" />
      <path d="M7 5.5q1-1.5 2.5-1.5" stroke="#fff" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

const DECOR = [
  { Icon: Tree, top: '16%', left: '3%', size: 30, dur: 8 },
  { Icon: Present, top: '78%', left: '92%', size: 26, dur: 7 },
  { Icon: CandyCane, top: '62%', left: '2.5%', size: 22, dur: 9 },
  { Icon: Bell, top: '24%', left: '94%', size: 24, dur: 6.5 },
  { Icon: Present, top: '90%', left: '8%', size: 20, dur: 8.5 },
  { Icon: Tree, top: '48%', left: '96%', size: 22, dur: 7.5 },
]

/* Fixed positions so the snowfall looks the same on every render. */
const FLAKES = [
  [4, 9, 13, 0], [12, 7, 17, 5], [21, 11, 15, 2], [30, 6, 19, 8], [38, 9, 14, 11],
  [47, 7, 18, 3], [55, 12, 16, 7], [63, 6, 20, 1], [71, 10, 15, 9], [79, 8, 18, 4],
  [87, 11, 14, 6], [95, 7, 17, 10], [17, 6, 21, 13], [59, 8, 22, 12],
]

export default function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-grid" />

      <div className="garland">
        <svg className="garland-wire" viewBox={`0 0 ${BULBS * 10} 10`} preserveAspectRatio="none">
          <path
            d={Array.from({ length: BULBS }, (_, i) => `${i === 0 ? 'M0 1' : ''}Q${i * 10 + 5} 9 ${i * 10 + 10} 1`).join('')}
            fill="none"
            stroke={INK}
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {Array.from({ length: BULBS }, (_, i) => (
          <span
            key={i}
            className="bulb"
            style={{
              left: `${((i + 0.5) / BULBS) * 100}%`,
              '--bulb': BULB_COLORS[i % BULB_COLORS.length],
              animationDelay: `${(i % 4) * 0.45}s`,
            }}
          />
        ))}
      </div>

      {FLAKES.map(([left, size, dur, delay], index) => (
        <span
          key={`s${index}`}
          className="snowflake"
          style={{ left: `${left}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `${-delay}s` }}
        >
          <Snowflake />
        </span>
      ))}

      {DECOR.map(({ Icon, top, left, size, dur }, index) => (
        <span
          className="floaty"
          key={index}
          style={{ top, left, width: size, height: size * 1.2, animationDuration: `${dur}s`, animationDelay: `${-index * 0.9}s` }}
        >
          <Icon />
        </span>
      ))}
    </div>
  )
}
