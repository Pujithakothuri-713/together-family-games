import { useEffect, useState } from 'react'
import Button from '../../components/Button.jsx'
import Confetti from '../../components/Confetti.jsx'
import GameStage from '../../components/GameStage.jsx'
import Scoreboard from '../../components/Scoreboard.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'

const GAME_ID = 'who-is-that'
const ROUND_PHASES = new Set(['UPLOAD', 'GUESS', 'REVEAL'])
const PHASE_STEPS = [
  { key: 'LOBBY', label: 'Ready' },
  { key: 'UPLOAD', label: 'Photos' },
  { key: 'GUESS', label: 'Guess' },
  { key: 'REVEAL', label: 'Reveal' },
]
/** Image types the backend's getUploadUrl accepts. */
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIDE = 1600
const MAX_UNTOUCHED_BYTES = 1.5 * 1024 * 1024

/**
 * Shrink big photos (phone pictures are often 5 MB+) to a JPEG of at most MAX_SIDE pixels,
 * so uploads are quick. Small images, or any failure, keep the original file.
 */
async function prepareImage(file) {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= MAX_UNTOUCHED_BYTES) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob ?? file
  } catch {
    return file
  }
}

/** Optional answer choices: always include the right name, drop duplicates, shuffle. */
function buildOptions(rawChoices, answerName) {
  const seen = new Set()
  const options = []
  for (const choice of [...rawChoices.split(','), answerName]) {
    const value = choice.trim()
    if (value && !seen.has(value.toLocaleLowerCase())) {
      seen.add(value.toLocaleLowerCase())
      options.push(value)
    }
  }
  if (options.length < 2) return [] // a single choice is no choice: players type a name instead
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  return options
}

const sameName = (a, b) =>
  typeof a === 'string' && typeof b === 'string' && a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

export default function WhoIsThat() {
  const game = getGameById(GAME_ID)
  const {
    isHost,
    playerId,
    room,
    syncError,
    startWhoIsThat,
    addPhoto,
    startPhotoGuess,
    submitPhotoGuesses,
    revealWhoIsThat,
    resetRoom,
  } = useGame()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [answerName, setAnswerName] = useState('')
  const [choices, setChoices] = useState('')
  const [fileInputKey, setFileInputKey] = useState(0)
  const [tags, setTags] = useState({}) // imageUrl → name, so the host remembers whom they tagged
  const [guesses, setGuesses] = useState({})

  useEffect(() => {
    document.title = `${game.title} — Together`
  }, [game])

  // Preview the chosen image; free the object URL when it changes.
  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // A new round (Play again) starts with empty forms.
  useEffect(() => {
    setFile(null)
    setAnswerName('')
    setChoices('')
    setTags({})
    setGuesses({})
  }, [room.round])

  const active = room.gameType === 'WHO_IS_THAT'
  const inRound = active && ROUND_PHASES.has(room.phase)
  const backTo = isHost ? '/games' : '/lobby'
  const nameOf = (id) => room.players.find((player) => player.playerId === id)?.name ?? 'Someone'
  const guesserCount = Math.max(0, room.players.length - 1)
  const hasGuessed =
    room.photoGuessedPlayerIds.includes(playerId) || Object.keys(room.myPhotoGuesses).length > 0

  async function runAction(action) {
    setError('')
    setLoading(true)
    try {
      await action()
    } catch (err) {
      setError(err.message || 'The game action failed.')
    } finally {
      setLoading(false)
    }
  }

  function onPickFile(event) {
    setError('')
    const picked = event.target.files?.[0] ?? null
    if (picked && !ACCEPTED_TYPES.includes(picked.type)) {
      setError('Please choose a JPEG, PNG or WebP image.')
      setFile(null)
      return
    }
    setFile(picked)
  }

  async function onAddPhoto(event) {
    event.preventDefault()
    const name = answerName.trim()
    if (!file) {
      setError('Choose a photo first.')
      return
    }
    if (!name) {
      setError('Write who is in the photo.')
      return
    }
    await runAction(async () => {
      const image = await prepareImage(file)
      const imageUrl = await addPhoto(image, name, buildOptions(choices, name))
      setTags((current) => ({ ...current, [imageUrl]: name }))
      setFile(null)
      setAnswerName('')
      setChoices('')
      setFileInputKey((key) => key + 1) // clears the file input
    })
  }

  async function onSubmitGuesses(event) {
    event.preventDefault()
    const picked = {}
    for (const photo of room.photos) {
      const guess = (guesses[photo.id] ?? '').trim()
      if (guess) picked[photo.id] = guess
    }
    if (Object.keys(picked).length === 0) {
      setError('Name at least one photo.')
      return
    }
    await runAction(() => submitPhotoGuesses(picked))
  }

  const photoImage = (photo, index) => (
    <div className="polaroid" style={{ '--tilt': `${index % 2 ? 1.5 : -1.5}deg` }}>
      <img className="photo-frame" src={photo.imageUrl} alt={`Family photo ${index + 1}`} loading="lazy" />
    </div>
  )

  const mood =
    inRound && room.phase === 'REVEAL'
      ? 'happy'
      : inRound && room.phase === 'GUESS' && (hasGuessed || isHost)
        ? 'happy'
        : inRound
          ? 'think'
          : 'idle'

  return (
    <GameStage
      game={game}
      mascot="camera"
      mascotColor={3}
      mood={mood}
      theme="peach"
      phases={PHASE_STEPS}
      phase={inRound ? room.phase : 'LOBBY'}
      backTo={backTo}
      backLabel={isHost ? 'All games' : 'Lobby'}
    >
      {/* LOBBY / not active: rules, then Start for the host */}
      {!inRound ? (
        <>
          <p className="lede">{game.description}</p>
          <ol className="steps">
            {game.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {!active ? (
            <div className="status-card" role="status">
              <p>This room is set up for a different game. The host can switch games between rounds.</p>
              <Button to="/lobby" variant="ghost" size="sm">
                Open lobby
              </Button>
            </div>
          ) : room.phase === 'LOBBY' && isHost ? (
            <div className="form-actions">
              <Button onClick={() => runAction(startWhoIsThat)} disabled={loading} size="lg">
                {loading ? 'Starting…' : '▶ Start adding photos'}
              </Button>
              <Button to="/lobby" variant="ghost">
                Open lobby
              </Button>
            </div>
          ) : (
            <div className="status-card" role="status">
              <p>Waiting for the host to start the photo round.</p>
              <Button to="/lobby" variant="ghost" size="sm">
                Open lobby
              </Button>
            </div>
          )}
        </>
      ) : null}

      {/* UPLOAD: host adds photos; everyone else waits */}
      {inRound && room.phase === 'UPLOAD' ? (
        isHost ? (
          <section>
            <form onSubmit={onAddPhoto} noValidate className="host-card">
              <h2>Add family photos</h2>
              <p className="note">Add old family photos and tag who is in each one.</p>
              <div className="field">
                <label htmlFor="photo-file">Photo</label>
                <input
                  key={fileInputKey}
                  id="photo-file"
                  type="file"
                  accept={ACCEPTED_TYPES.join(',')}
                  onChange={onPickFile}
                />
              </div>
              {previewUrl ? (
                <div className="polaroid polaroid--preview">
                  <img className="photo-frame" src={previewUrl} alt="Preview of the chosen photo" />
                </div>
              ) : null}
              <div className="field">
                <label htmlFor="photo-answer">Who is in this photo?</label>
                <input
                  id="photo-answer"
                  value={answerName}
                  onChange={(event) => setAnswerName(event.target.value)}
                  maxLength={40}
                  placeholder="Nani"
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label htmlFor="photo-choices">Answer choices (optional, separated by commas)</label>
                <input
                  id="photo-choices"
                  value={choices}
                  onChange={(event) => setChoices(event.target.value)}
                  placeholder="Asha, Dev, Maya"
                  autoComplete="off"
                />
              </div>
              <p className="note">
                With choices, players pick one; the right name is added automatically. Without
                choices, players type a name.
              </p>
              <div className="form-actions">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Uploading…' : '+ Add photo'}
                </Button>
              </div>
            </form>

            <div className="section-head">
              <h3>Photos added</h3>
              <span className="chip chip--accent">{room.photos.length}</span>
            </div>
            {room.photos.length > 0 ? (
              <ul className="photo-grid">
                {room.photos.map((photo, index) => (
                  <li key={photo.id}>
                    {photoImage(photo, index)}
                    <p className="note">
                      {tags[photo.imageUrl] ? `Tagged: ${tags[photo.imageUrl]}` : 'Tagged'}
                      {photo.options.length > 0 ? ` · ${photo.options.length} choices` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="note">No photos yet. Add at least one to start guessing.</p>
            )}
            <div className="host-bar">
              <span className="pixel-label">Host</span>
              <Button
                onClick={() => runAction(startPhotoGuess)}
                disabled={loading || room.photos.length === 0}
                variant="teal"
              >
                {loading ? 'Starting…' : 'Start guessing'}
              </Button>
            </div>
          </section>
        ) : (
          <div className="waiting" role="status">
            <h2>The host is adding family photos…</h2>
            <p className="note">{room.photosCount} added so far. The photos will appear here automatically.</p>
            <span className="dots dots--big" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </div>
        )
      ) : null}

      {/* GUESS: players name each photo; the host watches */}
      {inRound && room.phase === 'GUESS' ? (
        <section>
          <div className="section-head">
            <h2>Who is that?</h2>
            <span className="chip chip--accent">
              {room.photoGuessedPlayerIds.length} / {guesserCount} guessed
            </span>
          </div>
          {isHost ? (
            <>
              <p className="status-card status-card--done" role="status">
                Everyone is guessing your photos.
              </p>
              <div className="host-bar">
                <span className="pixel-label">Host</span>
                <Button onClick={() => runAction(revealWhoIsThat)} disabled={loading} variant="teal">
                  {loading ? 'Revealing…' : 'Reveal and score'}
                </Button>
              </div>
            </>
          ) : hasGuessed ? (
            <p className="status-card status-card--done" role="status">
              Your guesses are in. Waiting for the reveal.
            </p>
          ) : (
            <form onSubmit={onSubmitGuesses}>
              <div className="photo-grid photo-grid--guess">
                {room.photos.map((photo, index) => (
                  <fieldset className="question-card" key={photo.id}>
                    <legend>
                      <span className="clue-num">Photo {index + 1}</span>
                    </legend>
                    {photoImage(photo, index)}
                    {photo.options.length > 0 ? (
                      <ul className="option-list">
                        {photo.options.map((option) => (
                          <li key={option}>
                            <label className="option-row">
                              <input
                                type="radio"
                                name={`photo-${photo.id}`}
                                checked={guesses[photo.id] === option}
                                onChange={() =>
                                  setGuesses((current) => ({ ...current, [photo.id]: option }))
                                }
                              />
                              <span>{option}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="field">
                        <label htmlFor={`guess-${photo.id}`}>Who is this?</label>
                        <input
                          id={`guess-${photo.id}`}
                          value={guesses[photo.id] ?? ''}
                          onChange={(event) =>
                            setGuesses((current) => ({ ...current, [photo.id]: event.target.value }))
                          }
                          maxLength={40}
                          autoComplete="off"
                        />
                      </div>
                    )}
                  </fieldset>
                ))}
              </div>
              <div className="form-actions">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit guesses'}
                </Button>
              </div>
            </form>
          )}
        </section>
      ) : null}

      {/* REVEAL: right names, everyone's guesses, scores */}
      {inRound && room.phase === 'REVEAL' ? (
        <section>
          <Confetti key={room.round} />
          <h2 className="reveal-title">Who was that?</h2>
          <div className="photo-grid">
            {room.photos.map((photo, index) => (
              <article className="reveal-card" key={photo.id}>
                {photoImage(photo, index)}
                <p className="reveal-answer">
                  It was <strong>{photo.answerName ?? '—'}</strong>
                </p>
                <ul className="guess-list">
                  {Object.entries(room.photoGuesses).map(([guesserId, playerGuesses]) => {
                    const guess = playerGuesses[photo.id]
                    const right = sameName(guess, photo.answerName)
                    return (
                      <li key={guesserId} className={right ? 'is-right' : ''}>
                        {nameOf(guesserId)} said {guess || 'nothing'}
                        {right ? <span className="tick" aria-label="correct"> ✓</span> : null}
                      </li>
                    )
                  })}
                </ul>
              </article>
            ))}
          </div>
          <Scoreboard players={room.players} notes={{ [room.hostId]: 'host' }} />
          {isHost ? (
            <div className="form-actions">
              <Button onClick={() => runAction(resetRoom)} disabled={loading} size="lg">
                {loading ? 'Resetting…' : '↻ Play again'}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {syncError ? <p className="note" role="status">{syncError}</p> : null}
    </GameStage>
  )
}
