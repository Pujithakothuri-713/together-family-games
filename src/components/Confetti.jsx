import { useEffect, useMemo, useState } from 'react'

const COLORS = ['#f2b81d', '#e8735a', '#2a9d8f', '#fff8e7', '#f3c27f']

/** A one-shot burst of pixel confetti and coins. Re-key it to play again. */
export default function Confetti({ pieces = 36 }) {
  const [done, setDone] = useState(false)
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 1.8 + Math.random() * 1.4,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() - 0.5) * 720,
        color: COLORS[i % COLORS.length],
        coin: i % 6 === 0,
      })),
    [pieces],
  )

  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 3600)
    return () => window.clearTimeout(id)
  }, [])

  if (done) return null

  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((bit, i) => (
        <span
          key={i}
          className={bit.coin ? 'confetti-bit confetti-coin' : 'confetti-bit'}
          style={{
            left: `${bit.left}%`,
            background: bit.coin ? undefined : bit.color,
            animationDelay: `${bit.delay}s`,
            animationDuration: `${bit.dur}s`,
            '--drift': `${bit.drift}px`,
            '--spin': `${bit.spin}deg`,
          }}
        />
      ))}
    </div>
  )
}
