import { useId } from 'react'

/**
 * Together's holiday mascots: shaded, outlined SVG characters drawn in one shared style
 * (same outline weight, gloss, faces and palette). Motion is CSS-only (.bot-* in global.css).
 *
 * kind:  'detective' gingerbread · 'quiz' snowman · 'camera' penguin · 'imposter' elf
 *        'wave' waving reindeer · 'player' one of the five, chosen by `color` (seat number)
 * mood:  'idle' | 'happy' | 'sad' | 'think'
 *
 * The name stays "Bot" so every page keeps using the same component.
 */
const INK = '#3b2416'
const CAST = ['reindeer', 'gingerbread', 'snowman', 'penguin', 'elf']

const GRADIENTS = {
  gb: ['#f6bd85', '#c27a3f'],
  snow: ['#ffffff', '#cfe0e8'],
  pg: ['#6a8394', '#2c3944'],
  skin: ['#ffe2c6', '#eeb28a'],
  teal: ['#66cbbd', '#1f7a6f'],
  coral: ['#f9ad97', '#d65d43'],
  mustard: ['#ffdc76', '#dc9f0e'],
  fur: ['#ebbd93', '#b87745'],
  antler: ['#a9764d', '#734626'],
}

/* ---------- drawing helpers ---------- */

/** One part of a character silhouette. Lines are limbs (round, thick). */
function Shape({ p, outline }) {
  const { t, fill, w, ...geo } = p
  if (t === 'line') {
    return (
      <line {...geo} stroke={outline ? INK : fill} strokeWidth={outline ? w + 6 : w} strokeLinecap="round" />
    )
  }
  const Tag = t
  return (
    <Tag
      {...geo}
      fill={outline ? INK : fill}
      stroke={outline ? INK : 'none'}
      strokeWidth={outline ? 6 : 0}
      strokeLinejoin="round"
    />
  )
}

/** Draws all outlines first, then all fills, so overlapping parts merge into one clean silhouette. */
function Blob({ parts }) {
  return (
    <>
      {parts.map((p, i) => (
        <Shape key={`o${i}`} p={p} outline />
      ))}
      {parts.map((p, i) => (
        <Shape key={`f${i}`} p={p} />
      ))}
    </>
  )
}

function Gloss({ cx, cy, rx = 7, ry = 4 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity="0.5" transform={`rotate(-25 ${cx} ${cy})`} />
}

/** Shared face: same eyes, cheeks and mouths for every character. */
function Face({ x, y, gap = 8.5, mood, shifty, mouthDy = 9, noMouth = false, eye = INK }) {
  const eyes = [x - gap, x + gap]
  const happy = mood === 'happy'
  const sad = mood === 'sad'
  let eyeShapes
  if (happy) {
    eyeShapes = eyes.map((ex) => (
      <path key={ex} d={`M${ex - 4} ${y + 1}q4-6 8 0`} stroke={eye} strokeWidth="3" strokeLinecap="round" fill="none" />
    ))
  } else if (shifty) {
    eyeShapes = eyes.map((ex, i) => (
      <g key={ex}>
        <ellipse cx={ex} cy={y + 1} rx="3.4" ry="2.4" fill={eye} />
        <path d={i === 0 ? `M${ex - 5} ${y - 5}l9 2.5` : `M${ex + 5} ${y - 5}l-9 2.5`} stroke={eye} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    ))
  } else {
    eyeShapes = eyes.map((ex) => (
      <g key={ex}>
        <ellipse cx={ex} cy={y} rx="3.4" ry="4.4" fill={eye} />
        <circle cx={ex - 1.1} cy={y - 1.7} r="1.3" fill="#fff" />
        {sad ? <path d={`M${ex - 4} ${y - 7}l8 ${ex < x ? 2 : -2}`} stroke={eye} strokeWidth="2.2" strokeLinecap="round" /> : null}
      </g>
    ))
  }

  const my = y + mouthDy
  let mouth = null
  if (!noMouth) {
    if (happy) mouth = <path d={`M${x - 6} ${my - 1}h12q0 8-6 8t-6-8z`} fill="#7a2e1f" stroke={eye} strokeWidth="1.8" strokeLinejoin="round" />
    else if (sad) mouth = <path d={`M${x - 5} ${my + 3}q5-5 10 0`} stroke={eye} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    else if (shifty) mouth = <path d={`M${x - 5} ${my + 1}q6 3 10-3`} stroke={eye} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    else mouth = <path d={`M${x - 5} ${my}q5 5 10 0`} stroke={eye} strokeWidth="2.5" strokeLinecap="round" fill="none" />
  }

  return (
    <>
      <circle cx={x - gap - 5} cy={y + 6} r="3.4" fill="#f08a72" opacity="0.55" />
      <circle cx={x + gap + 5} cy={y + 6} r="3.4" fill="#f08a72" opacity="0.55" />
      <g className={shifty ? 'bot-eyes bot-shifty' : 'bot-eyes'}>{eyeShapes}</g>
      {mouth}
    </>
  )
}

/* ---------- the cast ---------- */

function Gingerbread({ g, face, hat, magnifier }) {
  return (
    <>
      <Blob
        parts={[
          { t: 'line', x1: 50, y1: 104, x2: 46, y2: 130, w: 16, fill: g.gb },
          { t: 'line', x1: 70, y1: 104, x2: 74, y2: 130, w: 16, fill: g.gb },
          { t: 'line', x1: 44, y1: 78, x2: 24, y2: 94, w: 15, fill: g.gb },
          { t: 'line', x1: 76, y1: 78, x2: 96, y2: 94, w: 15, fill: g.gb },
          { t: 'rect', x: 38, y: 62, width: 44, height: 50, rx: 20, fill: g.gb },
          { t: 'circle', cx: 60, cy: 42, r: 24, fill: g.gb },
        ]}
      />
      {/* icing */}
      <g stroke="#fff8e7" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M18 88q2 3 4 0q2 3 4 0" />
        <path d="M94 88q2 3 4 0q2 3 4 0" />
        <path d="M40 124q2 3 4 0q2 3 4 0q2 3 4 0" />
        <path d="M68 124q2 3 4 0q2 3 4 0q2 3 4 0" />
        {hat ? null : <path d="M44 26q4-6 8 0q4-6 8 0q4-6 8 0q4-6 8 0" />}
      </g>
      <circle cx="60" cy="77" r="4" fill="#e8735a" stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="90" r="4" fill="#2a9d8f" stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="103" r="4" fill="#f2b81d" stroke={INK} strokeWidth="2" />
      <Gloss cx={49} cy={32} />
      <Face x={60} y={45} {...face} />
      {hat ? (
        <g>
          <path d="M38 26Q39 6 60 6t22 20z" fill={g.teal} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="39" y="17" width="42" height="6" fill="#f2b81d" stroke={INK} strokeWidth="2" />
          <ellipse cx="60" cy="27" rx="30" ry="5.5" fill="#1f7a6f" stroke={INK} strokeWidth="3" />
        </g>
      ) : null}
      {magnifier ? (
        <g className="bot-magnifier">
          <line x1="96" y1="94" x2="103" y2="82" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="108" cy="73" r="10" fill="#d8f4f8" fillOpacity="0.75" stroke={INK} strokeWidth="3" />
          <path d="M103 69q3-3 6-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      ) : null}
    </>
  )
}

function Snowman({ g, face, waving }) {
  const twig = '#7a4a2a'
  return (
    <>
      <g stroke={twig} strokeWidth="3.6" strokeLinecap="round">
        <path d="M34 94L14 78M20 83l-6 3" fill="none" />
        {waving ? null : <path d="M86 94l20-16M100 83l6 3" fill="none" />}
      </g>
      {waving ? (
        <g className="bot-arm-wave" stroke={twig} strokeWidth="3.6" strokeLinecap="round">
          <path d="M80 86l16-26M90 70l7-2" fill="none" />
        </g>
      ) : null}
      <Blob
        parts={[
          { t: 'circle', cx: 60, cy: 104, r: 30, fill: g.snow },
          { t: 'circle', cx: 60, cy: 50, r: 22, fill: g.snow },
        ]}
      />
      <circle cx="60" cy="94" r="3" fill={INK} />
      <circle cx="60" cy="106" r="3" fill={INK} />
      <circle cx="60" cy="118" r="3" fill={INK} />
      <Gloss cx={51} cy={40} />
      <Gloss cx={45} cy={88} rx={8} ry={5} />
      <Face x={60} y={47} mouthDy={14} {...face} />
      <path d="M60 52l16 3-16 3z" fill="#f39a3d" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* scarf */}
      <path className="bot-scarf" d="M68 74l9 26-9 3-7-26z" fill={g.coral} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M40 68q20 10 40 0v8q-20 10-40 0z" fill={g.coral} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M50 72v8M60 74v8M70 72v8" stroke="#2a9d8f" strokeWidth="3" />
      {/* beanie */}
      <path d="M40 38q2-22 20-22t20 22z" fill={g.mustard} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="38" y="34" width="44" height="8" rx="4" fill="#2a9d8f" stroke={INK} strokeWidth="2.5" />
      <circle cx="60" cy="14" r="6" fill="#fff8e7" stroke={INK} strokeWidth="2.5" />
    </>
  )
}

function Penguin({ g, face, camera }) {
  return (
    <>
      <Blob
        parts={[
          { t: 'ellipse', cx: 47, cy: 134, rx: 10, ry: 5, fill: g.mustard },
          { t: 'ellipse', cx: 73, cy: 134, rx: 10, ry: 5, fill: g.mustard },
          { t: 'line', x1: 34, y1: 82, x2: 24, y2: 106, w: 12, fill: g.pg },
          { t: 'line', x1: 86, y1: 82, x2: 96, y2: 106, w: 12, fill: g.pg },
          { t: 'ellipse', cx: 60, cy: 88, rx: 30, ry: 44, fill: g.pg },
        ]}
      />
      <ellipse cx="60" cy="102" rx="21" ry="27" fill="#fff8e7" />
      <circle cx="51" cy="64" r="12" fill="#fff8e7" />
      <circle cx="69" cy="64" r="12" fill="#fff8e7" />
      <ellipse cx="60" cy="72" rx="15" ry="9" fill="#fff8e7" />
      <Gloss cx={44} cy={58} rx={5} ry={8} />
      <Face x={60} y={63} gap={9} noMouth {...face} />
      <path
        d={face.mood === 'happy' ? 'M54 71h12l-6 5zM55 77h10l-5 4z' : 'M54 71h12l-6 7z'}
        fill="#f2b81d"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* santa hat */}
      <path d="M36 48q8-30 34-32 20 0 28 20l-8 4q-6-12-16-10l10 18z" fill={g.coral} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="34" y="44" width="52" height="10" rx="5" fill="#fff8e7" stroke={INK} strokeWidth="2.5" />
      <circle className="bot-pom" cx="97" cy="40" r="6" fill="#fff8e7" stroke={INK} strokeWidth="2.5" />
      {camera ? (
        <g>
          <rect x="46" y="83" width="13" height="8" rx="2" fill="#5a4a40" stroke={INK} strokeWidth="2.5" />
          <rect x="37" y="88" width="46" height="30" rx="7" fill="#5a4a40" stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="103" r="11" fill="#2a1f1a" stroke="#fff8e7" strokeWidth="3" />
          <circle cx="60" cy="103" r="4.5" fill="#7fd6e6" />
          <circle cx="57" cy="100" r="1.6" fill="#fff" />
          <rect className="bot-flash" x="70" y="91" width="9" height="5" rx="1.5" fill="#f2b81d" stroke={INK} strokeWidth="1.5" />
        </g>
      ) : null}
    </>
  )
}

function Elf({ g, face, sweat }) {
  return (
    <>
      <Blob
        parts={[
          { t: 'ellipse', cx: 46, cy: 133, rx: 9, ry: 5, fill: g.teal },
          { t: 'ellipse', cx: 74, cy: 133, rx: 9, ry: 5, fill: g.teal },
          { t: 'line', x1: 50, y1: 112, x2: 49, y2: 128, w: 9, fill: '#fff8e7' },
          { t: 'line', x1: 70, y1: 112, x2: 71, y2: 128, w: 9, fill: '#fff8e7' },
          { t: 'line', x1: 44, y1: 80, x2: 28, y2: 98, w: 11, fill: g.teal },
          { t: 'line', x1: 76, y1: 80, x2: 92, y2: 98, w: 11, fill: g.teal },
          { t: 'circle', cx: 27, cy: 100, r: 6, fill: g.skin },
          { t: 'circle', cx: 93, cy: 100, r: 6, fill: g.skin },
          { t: 'path', d: 'M44 72h32l12 44q-28 6-56 0z', fill: g.teal },
          { t: 'path', d: 'M42 48L22 42 40 62z', fill: g.skin },
          { t: 'path', d: 'M78 48l20-6-18 20z', fill: g.skin },
          { t: 'circle', cx: 60, cy: 54, r: 21, fill: g.skin },
        ]}
      />
      {/* striped tights */}
      <line x1="50" y1="113" x2="49" y2="128" stroke="#e8735a" strokeWidth="9" strokeDasharray="3 3" />
      <line x1="70" y1="113" x2="71" y2="128" stroke="#e8735a" strokeWidth="9" strokeDasharray="3 3" />
      <rect x="37" y="100" width="46" height="7" fill="#5a3a26" />
      <rect x="55" y="99" width="10" height="9" rx="1.5" fill="#f2b81d" stroke={INK} strokeWidth="2" />
      <path d="M44 70h32l-4 8-6-5-6 5-6-5-6 5z" fill="#f2b81d" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <Gloss cx={51} cy={44} />
      <Face x={60} y={57} gap={8} {...face} />
      {/* hat with bell */}
      <path d="M38 42q8-30 32-34 16-2 22 10-10-4-18 0 6 10 8 24z" fill={g.coral} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="36" y="38" width="48" height="9" rx="4.5" fill="#fff8e7" stroke={INK} strokeWidth="2.5" />
      <g className="bot-bell">
        <circle cx="93" cy="19" r="5" fill="#f2b81d" stroke={INK} strokeWidth="2" />
        <path d="M91 20h4" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </g>
      {sweat ? <path className="bot-sweat" d="M100 50q5 7 0 10q-5-3 0-10z" fill="#9ad7f2" stroke={INK} strokeWidth="2" /> : null}
    </>
  )
}

function Reindeer({ g, face, waving }) {
  return (
    <>
      <Blob
        parts={[
          { t: 'line', x1: 48, y1: 32, x2: 40, y2: 12, w: 5, fill: g.antler },
          { t: 'line', x1: 43, y1: 21, x2: 31, y2: 17, w: 5, fill: g.antler },
          { t: 'line', x1: 72, y1: 32, x2: 80, y2: 12, w: 5, fill: g.antler },
          { t: 'line', x1: 77, y1: 21, x2: 89, y2: 17, w: 5, fill: g.antler },
        ]}
      />
      {waving ? (
        <g className="bot-arm-wave">
          <Blob
            parts={[
              { t: 'line', x1: 76, y1: 84, x2: 94, y2: 60, w: 12, fill: g.fur },
              { t: 'circle', cx: 96, cy: 57, r: 6, fill: '#5a3a26' },
            ]}
          />
        </g>
      ) : null}
      <Blob
        parts={[
          { t: 'ellipse', cx: 48, cy: 133, rx: 8, ry: 4.5, fill: '#5a3a26' },
          { t: 'ellipse', cx: 72, cy: 133, rx: 8, ry: 4.5, fill: '#5a3a26' },
          { t: 'line', x1: 50, y1: 108, x2: 48, y2: 129, w: 13, fill: g.fur },
          { t: 'line', x1: 70, y1: 108, x2: 72, y2: 129, w: 13, fill: g.fur },
          { t: 'line', x1: 44, y1: 82, x2: 28, y2: 98, w: 12, fill: g.fur },
          ...(waving ? [] : [{ t: 'line', x1: 76, y1: 82, x2: 92, y2: 98, w: 12, fill: g.fur }]),
          { t: 'circle', cx: 27, cy: 100, r: 5.5, fill: '#5a3a26' },
          ...(waving ? [] : [{ t: 'circle', cx: 93, cy: 100, r: 5.5, fill: '#5a3a26' }]),
          { t: 'rect', x: 40, y: 70, width: 40, height: 44, rx: 18, fill: g.fur },
          { t: 'path', d: 'M40 40q-16-8-10 6 4 3 10 1z', fill: g.fur },
          { t: 'path', d: 'M80 40q16-8 10 6-4 3-10 1z', fill: g.fur },
          { t: 'circle', cx: 60, cy: 48, r: 22, fill: g.fur },
        ]}
      />
      <ellipse cx="60" cy="96" rx="12" ry="12" fill="#fff1dc" />
      <ellipse cx="60" cy="59" rx="13" ry="9" fill="#fff1dc" />
      <Gloss cx={50} cy={36} />
      <Face x={60} y={44} gap={9} mouthDy={18} {...face} />
      <circle className="bot-nose" cx="60" cy="54" r="5.5" fill="#e8735a" stroke={INK} strokeWidth="2" />
      <circle cx="58.3" cy="52.3" r="1.5" fill="#fff" opacity="0.8" />
      <path d="M42 70q18 8 36 0v6q-18 8-36 0z" fill={g.coral} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <g className="bot-bell">
        <circle cx="60" cy="82" r="5" fill="#f2b81d" stroke={INK} strokeWidth="2" />
        <path d="M58 83h4" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </>
  )
}

/* ---------- component ---------- */

export default function Bot({
  kind = 'player',
  mood = 'idle',
  color = 0,
  host = false,
  size,
  delay = 0,
  label,
  className = '',
  onClick,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const g = Object.fromEntries(Object.keys(GRADIENTS).map((key) => [key, `url(#${key}${uid})`]))
  const shifty = kind === 'imposter' && mood !== 'happy'
  const face = { mood, shifty }

  const character =
    kind === 'detective'
      ? 'gingerbread'
      : kind === 'quiz'
        ? 'snowman'
        : kind === 'camera'
          ? 'penguin'
          : kind === 'imposter'
            ? 'elf'
            : kind === 'wave'
              ? 'reindeer'
              : CAST[((color % CAST.length) + CAST.length) % CAST.length]

  const classes = ['bot', `bot--${kind}`, `bot--${mood}`, onClick ? 'bot--clickable' : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <svg
      className={classes}
      viewBox="0 0 120 150"
      style={{ width: size, '--bot-delay': `${delay}s` }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      onClick={onClick}
    >
      <defs>
        {Object.entries(GRADIENTS).map(([key, [light, base]]) => (
          <linearGradient key={key} id={`${key}${uid}`} x1="0" y1="0" x2="0.45" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="1" stopColor={base} />
          </linearGradient>
        ))}
      </defs>

      <ellipse className="bot-shadow" cx="60" cy="143" rx="30" ry="5" fill={INK} opacity="0.18" />

      <g className="bot-body">
        {character === 'gingerbread' ? (
          <Gingerbread g={g} face={face} hat={kind === 'detective'} magnifier={kind === 'detective'} />
        ) : null}
        {character === 'snowman' ? <Snowman g={g} face={face} waving={false} /> : null}
        {character === 'penguin' ? <Penguin g={g} face={face} camera={kind === 'camera'} /> : null}
        {character === 'elf' ? <Elf g={g} face={face} sweat={kind === 'imposter'} /> : null}
        {character === 'reindeer' ? <Reindeer g={g} face={face} waving={kind === 'wave'} /> : null}

        {kind === 'quiz' ? (
          <g className="bot-bubble">
            <rect x="90" y="0" width="28" height="24" rx="8" fill="#fff8e7" stroke={INK} strokeWidth="2.5" />
            <path d="M96 23l-4 7 9-6" fill="#fff8e7" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
            <text x="104" y="18" textAnchor="middle" fontFamily="'Pixelify Sans', monospace" fontSize="17" fontWeight="700" fill="#e8735a">
              ?
            </text>
          </g>
        ) : null}

        {host ? (
          <path
            className="bot-crown"
            d="M16 4l3 7.4 8 .4-6.2 5 2.2 7.7-7-4.4-7 4.4 2.2-7.7L5 11.8l8-.4z"
            fill="#f2b81d"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : null}
      </g>
    </svg>
  )
}
