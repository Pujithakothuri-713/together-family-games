import { useEffect, useRef, useState } from 'react'

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Animates a number from its previous value to `value` (arcade score style). */
export default function CountUp({ value = 0, duration = 900, pad = 0 }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const start = from.current
    const target = Number(value) || 0
    if (start === target || reducedMotion()) {
      from.current = target
      setShown(target)
      return undefined
    }
    let frame
    const began = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - began) / duration)
      const eased = 1 - (1 - t) ** 3
      const current = Math.round(start + (target - start) * eased)
      setShown(current)
      if (t < 1) frame = requestAnimationFrame(tick)
      else from.current = target
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      from.current = target
    }
  }, [value, duration])

  return <>{String(shown).padStart(pad, '0')}</>
}
