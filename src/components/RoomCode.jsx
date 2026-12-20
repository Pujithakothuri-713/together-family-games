import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export default function RoomCode({ code, compact = false }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')

  async function copyCode() {
    setCopyError('')
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
      setCopyError('Could not copy automatically. Select the code and copy it yourself.')
    }
  }

  return (
    <div className={compact ? 'room-code room-code--compact' : 'room-code'}>
      <p className="pixel-label">Room code</p>
      <div className="code-block">
        <p className="code-value" aria-live="polite">
          {String(code ?? '')
            .split('')
            .map((char, index) => (
              <span key={index} style={{ '--i': index }}>
                {char}
              </span>
            ))}
        </p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={copyCode}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {copyError ? (
        <p className="field-error" role="alert">
          {copyError}
        </p>
      ) : null}
    </div>
  )
}
