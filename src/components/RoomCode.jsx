import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Button from './Button.jsx'

export default function RoomCode({ code }) {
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
    <div>
      <p className="kicker">Room code</p>
      <div className="code-block">
        <p className="code-value" aria-live="polite">
          {code}
        </p>
        <Button variant="ghost" onClick={copyCode}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {copyError ? (
        <p className="field-error" role="alert">
          {copyError}
        </p>
      ) : null}
    </div>
  )
}
