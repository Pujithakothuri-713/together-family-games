import { useEffect, useState } from 'react'
import Button from '../../components/Button.jsx'
import Confetti from '../../components/Confetti.jsx'
import GameStage from '../../components/GameStage.jsx'
import Scoreboard from '../../components/Scoreboard.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'
import { RECOMMENDED_QUESTIONS } from './recommendedQuestions.js'

const GAME_ID = 'who-knows-me-better'
const ROUND_PHASES = new Set(['QUESTIONS', 'ANSWER', 'REVEAL'])
const PHASE_STEPS = [
  { key: 'LOBBY', label: 'Spotlight' },
  { key: 'QUESTIONS', label: 'Write' },
  { key: 'ANSWER', label: 'Answer' },
  { key: 'REVEAL', label: 'Reveal' },
]
const MIN_QUESTIONS = 5
const MAX_QUESTIONS = 10
const OPTION_SLOTS = 4 // shown at first; "Add option" goes up to MAX_OPTIONS
const MAX_OPTIONS = 6

const blankQuestion = () => ({ text: '', options: Array(OPTION_SLOTS).fill(''), correctIndex: null })
const blankDrafts = () => Array.from({ length: MIN_QUESTIONS }, blankQuestion)

/**
 * Turn the spotlight's drafts into the API shape [{ prompt, options, correctIndex }].
 * Empty option slots are dropped, and correctIndex is re-numbered to match.
 */
function buildQuestions(drafts) {
  const questions = []
  for (const [i, draft] of drafts.entries()) {
    const number = i + 1
    const text = draft.text.trim()
    if (!text) return { error: `Question ${number} needs some text.` }

    const filled = draft.options
      .map((option, index) => ({ value: option.trim(), index }))
      .filter((option) => option.value)
    if (filled.length < 2) return { error: `Question ${number} needs at least 2 options.` }

    const lowered = filled.map((option) => option.value.toLocaleLowerCase())
    if (new Set(lowered).size !== lowered.length) {
      return { error: `Question ${number} has the same option twice.` }
    }

    const correctIndex = filled.findIndex((option) => option.index === draft.correctIndex)
    if (correctIndex === -1) return { error: `Mark the correct answer for question ${number}.` }

    questions.push({ prompt: text, options: filled.map((option) => option.value), correctIndex })
  }
  return { questions }
}

export default function WhoKnowsMeBetter() {
  const game = getGameById(GAME_ID)
  const {
    isHost,
    playerId,
    room,
    syncError,
    setSpotlight,
    startQuestions,
    submitQuestions,
    submitAnswers,
    revealKnowsMe,
    resetRoom,
  } = useGame()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [spotlightChoice, setSpotlightChoice] = useState('')
  const [drafts, setDrafts] = useState(blankDrafts)
  const [answers, setAnswers] = useState({})

  useEffect(() => {
    document.title = `${game.title} — Together`
  }, [game])

  // A new round (Play again) starts with empty forms.
  useEffect(() => {
    setDrafts(blankDrafts())
    setAnswers({})
    setSpotlightChoice('')
  }, [room.round])

  const active = room.gameType === 'KNOWS_ME'
  const inRound = active && ROUND_PHASES.has(room.phase)
  const backTo = isHost ? '/games' : '/lobby'
  const nameOf = (id) => room.players.find((player) => player.playerId === id)?.name ?? 'Someone'
  const spotlightName = nameOf(room.spotlightId)
  const isSpotlight = Boolean(playerId) && room.spotlightId === playerId
  const answererCount = Math.max(0, room.players.length - 1)
  const answeredCount = room.answeredPlayerIds.length
  const myAnswersSubmitted =
    room.answeredPlayerIds.includes(playerId) || Object.keys(room.myAnswers).length > 0
  const spotlightId = spotlightChoice || room.spotlightId || room.players[0]?.playerId || ''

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

  function updateDraft(index, patch) {
    setDrafts((current) => current.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)))
  }

  function updateOption(index, slot, value) {
    setDrafts((current) =>
      current.map((draft, i) =>
        i === index
          ? { ...draft, options: draft.options.map((option, j) => (j === slot ? value : option)) }
          : draft,
      ),
    )
  }

  function applySuggestion(index, suggestionIndex) {
    const suggestion = RECOMMENDED_QUESTIONS[suggestionIndex]
    if (!suggestion) return
    const options = Array.from({ length: OPTION_SLOTS }, (_, j) => suggestion.options[j] ?? '')
    updateDraft(index, { text: suggestion.text, options, correctIndex: null })
  }

  function addOption(index) {
    setDrafts((current) =>
      current.map((draft, i) =>
        i === index && draft.options.length < MAX_OPTIONS
          ? { ...draft, options: [...draft.options, ''] }
          : draft,
      ),
    )
  }

  function chooseSpotlight(id) {
    setSpotlightChoice(id)
    // Save it on the room so everyone sees who is in the spotlight.
    runAction(() => setSpotlight(id))
  }

  function addQuestion() {
    setDrafts((current) => (current.length < MAX_QUESTIONS ? [...current, blankQuestion()] : current))
  }

  function removeQuestion(index) {
    setDrafts((current) =>
      current.length > MIN_QUESTIONS ? current.filter((_, i) => i !== index) : current,
    )
  }

  async function onSubmitQuestions(event) {
    event.preventDefault()
    const { questions, error: problem } = buildQuestions(drafts)
    if (problem) {
      setError(problem)
      return
    }
    await runAction(() => submitQuestions(questions))
  }

  async function onSubmitAnswers(event) {
    event.preventDefault()
    const picked = {}
    for (const question of room.questions) {
      if (Number.isInteger(answers[question.id])) picked[question.id] = answers[question.id]
    }
    if (Object.keys(picked).length === 0) {
      setError('Answer at least one question.')
      return
    }
    await runAction(() => submitAnswers(picked))
  }

  const revealButton = isHost ? (
    <div className="host-bar">
      <span className="pixel-label">Host</span>
      <Button onClick={() => runAction(revealKnowsMe)} disabled={loading} variant="teal">
        {loading ? 'Revealing…' : 'Reveal and score'}
      </Button>
    </div>
  ) : null

  const mood =
    inRound && room.phase === 'REVEAL'
      ? 'happy'
      : inRound && room.phase === 'ANSWER' && (myAnswersSubmitted || isSpotlight)
        ? 'happy'
        : inRound
          ? 'think'
          : 'idle'

  return (
    <GameStage
      game={game}
      mascot="quiz"
      mascotColor={1}
      mood={mood}
      theme="teal"
      phases={PHASE_STEPS}
      phase={inRound ? room.phase : 'LOBBY'}
      backTo={backTo}
      backLabel={isHost ? 'All games' : 'Lobby'}
    >
      {/* LOBBY / not active: rules, then spotlight choice for the host */}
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
            <div className="host-card">
              <div className="field">
                <label htmlFor="spotlight">Who is in the spotlight?</label>
                <select
                  id="spotlight"
                  value={spotlightId}
                  onChange={(event) => chooseSpotlight(event.target.value)}
                >
                  {room.players.map((player) => (
                    <option key={player.playerId} value={player.playerId}>
                      {player.name}
                      {player.playerId === playerId ? ' (you)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              {room.players.length < 2 ? (
                <p className="note">At least 2 players are needed. Share the room code first.</p>
              ) : null}
              <div className="form-actions">
                <Button
                  onClick={() => runAction(() => startQuestions(spotlightId))}
                  disabled={loading || room.players.length < 2}
                  size="lg"
                >
                  {loading ? 'Starting…' : '▶ Start the round'}
                </Button>
                <Button to="/lobby" variant="ghost">
                  Open lobby
                </Button>
              </div>
            </div>
          ) : (
            <div className="status-card" role="status">
              <p>
                {room.spotlightId
                  ? `${spotlightName} will be in the spotlight. Waiting for the host to start.`
                  : 'Waiting for the host to choose the spotlight and start.'}
              </p>
              <Button to="/lobby" variant="ghost" size="sm">
                Open lobby
              </Button>
            </div>
          )}
        </>
      ) : null}

      {/* QUESTIONS: the spotlight writes questions; everyone else waits */}
      {inRound && room.phase === 'QUESTIONS' ? (
        isSpotlight ? (
          <form onSubmit={onSubmitQuestions} noValidate>
            <div className="section-head">
              <h2>You&apos;re in the spotlight!</h2>
              <span className="chip chip--accent">
                {drafts.length} / {MAX_QUESTIONS} questions
              </span>
            </div>
            <p className="lede">
              Write {MIN_QUESTIONS}–{MAX_QUESTIONS} questions about yourself and mark the correct
              answer for each.
            </p>
            {drafts.map((draft, i) => (
              <fieldset className="question-card" key={i}>
                <legend>
                  <span className="clue-num">Q{i + 1}</span>
                </legend>
                <div className="field">
                  <label htmlFor={`suggest-${i}`}>Recommended questions</label>
                  <select
                    id={`suggest-${i}`}
                    value=""
                    onChange={(event) => applySuggestion(i, Number(event.target.value))}
                  >
                    <option value="">Pick one to fill in, or write your own below</option>
                    {RECOMMENDED_QUESTIONS.map((suggestion, s) => (
                      <option key={suggestion.text} value={s}>
                        {suggestion.text}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`question-${i}`}>Question</label>
                  <input
                    id={`question-${i}`}
                    value={draft.text}
                    onChange={(event) => updateDraft(i, { text: event.target.value })}
                    maxLength={200}
                    placeholder="What is my comfort food?"
                  />
                </div>
                <p className="note">Options (2 to {MAX_OPTIONS}). Tick the correct one.</p>
                <ul className="option-list">
                  {draft.options.map((option, slot) => (
                    <li className="option-row option-row--edit" key={slot}>
                      <input
                        type="radio"
                        name={`correct-${i}`}
                        checked={draft.correctIndex === slot}
                        onChange={() => updateDraft(i, { correctIndex: slot })}
                        disabled={!option.trim()}
                        aria-label={`Option ${slot + 1} is the correct answer`}
                      />
                      <input
                        type="text"
                        value={option}
                        onChange={(event) => updateOption(i, slot, event.target.value)}
                        maxLength={80}
                        placeholder={slot < 2 ? `Option ${slot + 1}` : `Option ${slot + 1} (optional)`}
                        aria-label={`Question ${i + 1}, option ${slot + 1}`}
                      />
                    </li>
                  ))}
                </ul>
                <div className="form-actions">
                  {draft.options.length < MAX_OPTIONS ? (
                    <Button variant="ghost" size="sm" onClick={() => addOption(i)}>
                      + Add option
                    </Button>
                  ) : null}
                  {drafts.length > MIN_QUESTIONS ? (
                    <Button variant="ghost" size="sm" onClick={() => removeQuestion(i)}>
                      Remove question
                    </Button>
                  ) : null}
                </div>
              </fieldset>
            ))}
            <div className="form-actions sticky-actions">
              <Button variant="ghost" onClick={addQuestion} disabled={drafts.length >= MAX_QUESTIONS}>
                + Add question
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Submitting…' : 'Submit questions'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="waiting" role="status">
            <h2>{spotlightName} is writing questions…</h2>
            <p className="note">Get ready. The questions will appear here automatically.</p>
            <span className="dots dots--big" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </div>
        )
      ) : null}

      {/* ANSWER: everyone except the spotlight answers */}
      {inRound && room.phase === 'ANSWER' ? (
        <section>
          <div className="section-head">
            <h2>How well do you know {spotlightName}?</h2>
            <span className="chip chip--accent">
              {answeredCount} / {answererCount} answered
            </span>
          </div>
          {isSpotlight ? (
            <p className="status-card status-card--done" role="status">
              Everyone is answering your questions. Sit back and watch.
            </p>
          ) : myAnswersSubmitted ? (
            <p className="status-card status-card--done" role="status">
              Your answers are in. Waiting for the reveal.
            </p>
          ) : (
            <form onSubmit={onSubmitAnswers}>
              {room.questions.map((question, i) => (
                <fieldset className="question-card" key={question.id}>
                  <legend>
                    <span className="clue-num">Q{i + 1}</span> {question.text}
                  </legend>
                  <ul className="option-list option-list--grid">
                    {question.options.map((option, slot) => (
                      <li key={option}>
                        <label className="option-row">
                          <input
                            type="radio"
                            name={`answer-${question.id}`}
                            checked={answers[question.id] === slot}
                            onChange={() =>
                              setAnswers((current) => ({ ...current, [question.id]: slot }))
                            }
                          />
                          <span>{option}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              ))}
              <div className="form-actions sticky-actions">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit answers'}
                </Button>
              </div>
            </form>
          )}
          {revealButton}
        </section>
      ) : null}

      {/* REVEAL: correct answers, everyone's picks, scores */}
      {inRound && room.phase === 'REVEAL' ? (
        <section>
          <Confetti key={room.round} />
          <h2 className="reveal-title">How well do you know {spotlightName}?</h2>
          <div className="reveal-grid">
            {room.questions.map((question, i) => (
              <article className="reveal-card" key={question.id}>
                <p>
                  <span className="clue-num">Q{i + 1}</span> <strong>{question.text}</strong>
                </p>
                <p className="reveal-answer">
                  Answer: <strong>{question.options[question.correctIndex] ?? '—'}</strong>
                </p>
                <ul className="guess-list">
                  {Object.entries(room.answers ?? {}).map(([answererId, playerAnswers]) => {
                    const pick = playerAnswers[question.id]
                    const correct = pick === question.correctIndex
                    return (
                      <li key={answererId} className={correct ? 'is-right' : ''}>
                        {nameOf(answererId)} picked{' '}
                        {Number.isInteger(pick) ? question.options[pick] : 'nothing'}
                        {correct ? <span className="tick" aria-label="correct"> ✓</span> : null}
                      </li>
                    )
                  })}
                </ul>
              </article>
            ))}
          </div>
          <Scoreboard players={room.players} notes={{ [room.spotlightId]: 'spotlight' }} />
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
