import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/Button.jsx'
import Picture from '../../components/Picture.jsx'
import Shell from '../../components/Shell.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'
import art from '../../assets/illustrations/game-knows.svg'
import { RECOMMENDED_QUESTIONS } from './recommendedQuestions.js'

const GAME_ID = 'who-knows-me-better'
const ROUND_PHASES = new Set(['QUESTIONS', 'ANSWER', 'REVEAL'])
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
    <div className="form-actions">
      <Button onClick={() => runAction(revealKnowsMe)} disabled={loading}>
        {loading ? 'Revealing…' : 'Reveal and score'}
      </Button>
    </div>
  ) : null

  return (
    <Shell>
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={16} aria-hidden="true" />
        {isHost ? 'All games' : 'Lobby'}
      </Link>
      <section className="game-layout">
        <div>
          <p className="kicker">{inRound ? `Phase: ${room.phase}` : 'How to play'}</p>
          <h1>{game.title}</h1>
          {inRound ? null : <p className="lede">{game.description}</p>}

          {/* LOBBY / not active: rules, then spotlight choice for the host */}
          {!inRound ? (
            <>
              <ol className="steps">
                {game.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {!active ? (
                <div className="ready-panel" role="status">
                  <p>This room is set up for a different game. The host can switch games between rounds.</p>
                  <Button to="/lobby" variant="ghost">
                    Open lobby
                  </Button>
                </div>
              ) : room.phase === 'LOBBY' && isHost ? (
                <div className="ready-panel">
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
                    >
                      {loading ? 'Starting…' : 'Start the round'}
                    </Button>
                    <Button to="/lobby" variant="ghost">
                      Open lobby
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="ready-panel" role="status">
                  <p>
                    {room.spotlightId
                      ? `${spotlightName} will be in the spotlight. Waiting for the host to start.`
                      : 'Waiting for the host to choose the spotlight and start.'}
                  </p>
                  <Button to="/lobby" variant="ghost">
                    Open lobby
                  </Button>
                </div>
              )}
            </>
          ) : null}

          {/* QUESTIONS: the spotlight writes questions; everyone else waits */}
          {inRound && room.phase === 'QUESTIONS' ? (
            isSpotlight ? (
              <form className="ready-panel" onSubmit={onSubmitQuestions} noValidate>
                <p className="lede">
                  You are in the spotlight. Write {MIN_QUESTIONS}–{MAX_QUESTIONS} questions about
                  yourself and mark the correct answer for each.
                </p>
                {drafts.map((draft, i) => (
                  <fieldset className="question-card" key={i}>
                    <legend>Question {i + 1}</legend>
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
                    <p className="note">Options (2 to {MAX_OPTIONS}). Select the correct one.</p>
                    <ul className="option-list">
                      {draft.options.map((option, slot) => (
                        <li className="option-row" key={slot}>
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
                        <Button variant="ghost" onClick={() => addOption(i)}>
                          Add option
                        </Button>
                      ) : null}
                      {drafts.length > MIN_QUESTIONS ? (
                        <Button variant="ghost" onClick={() => removeQuestion(i)}>
                          Remove question
                        </Button>
                      ) : null}
                    </div>
                  </fieldset>
                ))}
                <p className="note">
                  {drafts.length} of {MAX_QUESTIONS} questions
                </p>
                <div className="form-actions">
                  <Button variant="ghost" onClick={addQuestion} disabled={drafts.length >= MAX_QUESTIONS}>
                    Add question
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Submitting…' : 'Submit questions'}
                  </Button>
                </div>
              </form>
            ) : (
              <section className="ready-panel" role="status">
                <p className="lede">{spotlightName} is writing questions about themselves.</p>
                <p className="note">Get ready. The questions will appear here automatically.</p>
              </section>
            )
          ) : null}

          {/* ANSWER: everyone except the spotlight answers */}
          {inRound && room.phase === 'ANSWER' ? (
            <section className="ready-panel">
              <p className="note">
                {answeredCount} of {answererCount} players have answered.
              </p>
              {isSpotlight ? (
                <p role="status">Everyone is answering your questions. Sit back and watch.</p>
              ) : myAnswersSubmitted ? (
                <p role="status">Your answers are in. Waiting for the reveal.</p>
              ) : (
                <form onSubmit={onSubmitAnswers}>
                  <p className="lede">How well do you know {spotlightName}?</p>
                  {room.questions.map((question, i) => (
                    <fieldset className="question-card" key={question.id}>
                      <legend>
                        {i + 1}. {question.text}
                      </legend>
                      <ul className="option-list">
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
                  <div className="form-actions">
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
            <section className="ready-panel">
              <h2>How well do you know {spotlightName}?</h2>
              {room.questions.map((question, i) => (
                <article className="question-card" key={question.id}>
                  <p>
                    <strong>
                      {i + 1}. {question.text}
                    </strong>
                  </p>
                  <p>Answer: {question.options[question.correctIndex] ?? '—'}</p>
                  <ul>
                    {Object.entries(room.answers ?? {}).map(([answererId, playerAnswers]) => {
                      const pick = playerAnswers[question.id]
                      const correct = pick === question.correctIndex
                      return (
                        <li key={answererId}>
                          {nameOf(answererId)} picked{' '}
                          {Number.isInteger(pick) ? question.options[pick] : 'nothing'}
                          {correct ? ' ✓' : ''}
                        </li>
                      )
                    })}
                  </ul>
                </article>
              ))}
              <h2>Scores</h2>
              <ul>
                {[...room.players]
                  .sort((a, b) => b.score - a.score)
                  .map((player) => (
                    <li key={player.playerId}>
                      {player.name}: {player.score} points
                      {player.playerId === room.spotlightId ? ' (spotlight)' : ''}
                    </li>
                  ))}
              </ul>
              {isHost ? (
                <div className="form-actions">
                  <Button onClick={() => runAction(resetRoom)} disabled={loading}>
                    {loading ? 'Resetting…' : 'Play again'}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {syncError ? <p className="note" role="status">{syncError}</p> : null}
        </div>
        <Picture src={art} alt={game.alt} />
      </section>
    </Shell>
  )
}
