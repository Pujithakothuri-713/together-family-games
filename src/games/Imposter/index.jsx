import { useEffect, useState } from 'react'
import Button from '../../components/Button.jsx'
import Confetti from '../../components/Confetti.jsx'
import GameStage from '../../components/GameStage.jsx'
import Scoreboard from '../../components/Scoreboard.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'

const GAME_ID = 'imposter'
const ROUND_PHASES = new Set(['CLUE', 'VOTE', 'REVEAL'])
const PHASE_STEPS = [
  { key: 'LOBBY', label: 'Deal' },
  { key: 'CLUE', label: 'Clues' },
  { key: 'VOTE', label: 'Vote' },
  { key: 'REVEAL', label: 'Reveal' },
]
const MIN_PLAYERS = 3

export default function Imposter() {
  const game = getGameById(GAME_ID)
  const {
    isHost,
    playerId,
    room,
    syncError,
    startImposter,
    submitClue,
    startImposterVote,
    submitImposterVote,
    revealImposter,
    resetRoom,
  } = useGame()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [clueText, setClueText] = useState('')
  const [voteChoice, setVoteChoice] = useState('')

  useEffect(() => {
    document.title = `${game.title} — Together`
  }, [game])

  // A new round (Play again) starts with empty forms.
  useEffect(() => {
    setClueText('')
    setVoteChoice('')
  }, [room.round])

  const active = room.gameType === 'IMPOSTER'
  const inRound = active && ROUND_PHASES.has(room.phase)
  const backTo = isHost ? '/games' : '/lobby'
  const nameOf = (id) => room.players.find((player) => player.playerId === id)?.name ?? 'Someone'
  const otherPlayers = room.players.filter((player) => player.playerId !== playerId)
  const hasClued = room.submittedCluePlayerIds.includes(playerId)
  const hasVoted = Boolean(room.myImposterVote) || room.votedPlayerIds.includes(playerId)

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

  async function onSubmitClue(event) {
    event.preventDefault()
    const text = clueText.trim()
    if (!text) {
      setError('Write a clue before sending it.')
      return
    }
    await runAction(async () => {
      await submitClue(text)
      setClueText('')
    })
  }

  async function onSubmitVote(event) {
    event.preventDefault()
    if (!voteChoice) {
      setError('Choose who you think the imposter is.')
      return
    }
    await runAction(() => submitImposterVote(voteChoice))
  }

  // The private role card, shown during CLUE and VOTE.
  const roleCard =
    room.myRole === 'IMPOSTER' ? (
      <section className="role-card role-card--imposter" aria-label="Your role">
        <p className="pixel-label">Your role · keep it secret</p>
        <h2>You are the imposter.</h2>
        <p className="note">
          {room.myWord
            ? `Your hint: ${room.myWord}. Blend in without knowing the real word.`
            : 'You don\u2019t know the secret word. Listen to the clues and blend in.'}
        </p>
      </section>
    ) : room.myRole === 'CIVILIAN' ? (
      <section className="role-card" aria-label="Your role">
        <p className="pixel-label">Your secret word</p>
        <h2 className="secret-word">{room.myWord ?? '—'}</h2>
        <p className="note">Give clues that prove you know it, without giving it away.</p>
      </section>
    ) : null

  const clueList =
    room.clues.length > 0 ? (
      <ul className="clue-list">
        {room.clues.map((clue, index) => (
          <li key={clue.playerId} style={{ '--i': index }}>
            <strong>{clue.name || nameOf(clue.playerId)}</strong>
            <span>“{clue.text}”</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="note">No clues yet.</p>
    )

  const mood =
    inRound && room.phase === 'REVEAL'
      ? room.imposterCaught
        ? 'happy'
        : 'sad'
      : inRound
        ? 'think'
        : 'idle'

  return (
    <GameStage
      game={game}
      mascot="imposter"
      mascotColor={6}
      mood={mood}
      theme="coral"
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
            <div className="host-card">
              {room.players.length < MIN_PLAYERS ? (
                <p className="note">
                  At least {MIN_PLAYERS} players are needed. Share the room code first.
                </p>
              ) : null}
              <div className="form-actions">
                <Button
                  onClick={() => runAction(startImposter)}
                  disabled={loading || room.players.length < MIN_PLAYERS}
                  size="lg"
                >
                  {loading ? 'Dealing words…' : '▶ Deal the words'}
                </Button>
                <Button to="/lobby" variant="ghost">
                  Open lobby
                </Button>
              </div>
            </div>
          ) : (
            <div className="status-card" role="status">
              <p>Waiting for the host to deal the words.</p>
              <Button to="/lobby" variant="ghost" size="sm">
                Open lobby
              </Button>
            </div>
          )}
        </>
      ) : null}

      {/* CLUE: see your role, give one clue */}
      {inRound && room.phase === 'CLUE' ? (
        <>
          {roleCard}
          <section>
            <div className="section-head">
              <h2>Clues</h2>
              <span className="chip chip--accent">
                {room.submittedCluePlayerIds.length} / {room.players.length} given
              </span>
            </div>
            {clueList}
            {hasClued ? (
              <p className="status-card status-card--done" role="status">
                Your clue is in. Waiting for the others.
              </p>
            ) : (
              <form onSubmit={onSubmitClue}>
                <div className="field">
                  <label htmlFor="clue">Your clue (one word or a short phrase)</label>
                  <input
                    id="clue"
                    value={clueText}
                    onChange={(event) => setClueText(event.target.value)}
                    maxLength={60}
                    autoComplete="off"
                  />
                </div>
                <div className="form-actions">
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Sending…' : 'Send clue'}
                  </Button>
                </div>
              </form>
            )}
            {isHost ? (
              <div className="host-bar">
                <span className="pixel-label">Host</span>
                <Button
                  onClick={() => runAction(startImposterVote)}
                  disabled={loading || room.clues.length === 0}
                  variant="teal"
                >
                  {loading ? 'Starting vote…' : 'Start voting'}
                </Button>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {/* VOTE: pick who the imposter is (not yourself) */}
      {inRound && room.phase === 'VOTE' ? (
        <>
          {roleCard}
          <section>
            <div className="section-head">
              <h2>Who is the imposter?</h2>
              <span className="chip chip--accent">
                {room.votedPlayerIds.length} / {room.players.length} voted
              </span>
            </div>
            {clueList}
            {hasVoted ? (
              <p className="status-card status-card--done" role="status">
                {room.myImposterVote
                  ? `You voted for ${nameOf(room.myImposterVote)}. Waiting for the reveal.`
                  : 'Your vote is in. Waiting for the reveal.'}
              </p>
            ) : (
              <form onSubmit={onSubmitVote}>
                <ul className="option-list option-list--grid">
                  {otherPlayers.map((player) => (
                    <li key={player.playerId}>
                      <label className="option-row">
                        <input
                          type="radio"
                          name="imposter-vote"
                          checked={voteChoice === player.playerId}
                          onChange={() => setVoteChoice(player.playerId)}
                        />
                        <span>{player.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="form-actions">
                  <Button type="submit" disabled={loading} variant="coral">
                    {loading ? 'Voting…' : 'Cast vote'}
                  </Button>
                </div>
              </form>
            )}
            {isHost ? (
              <div className="host-bar">
                <span className="pixel-label">Host</span>
                <Button onClick={() => runAction(revealImposter)} disabled={loading} variant="teal">
                  {loading ? 'Revealing…' : 'Reveal the imposter'}
                </Button>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {/* REVEAL: imposter, word, votes, scores */}
      {inRound && room.phase === 'REVEAL' ? (
        <section>
          {room.imposterCaught ? <Confetti key={room.round} /> : null}
          <div className={room.imposterCaught ? 'verdict verdict--caught' : 'verdict verdict--escaped'}>
            <p className="pixel-label">{room.imposterCaught ? 'Caught!' : 'Escaped!'}</p>
            <h2>
              {room.imposterCaught
                ? `${nameOf(room.imposterId)} was the imposter.`
                : `${nameOf(room.imposterId)} was the imposter, and got away with it.`}
            </h2>
            <p>
              The secret word was <strong className="secret-word">{room.secretWord ?? '—'}</strong>
            </p>
            <p className="note">
              {room.accusedPlayerId
                ? `Most votes went to ${nameOf(room.accusedPlayerId)}.`
                : 'No one got the most votes.'}
            </p>
          </div>
          <h3>Votes</h3>
          <ul className="guess-list">
            {Object.entries(room.imposterVotes).map(([voterId, targetId]) => (
              <li key={voterId} className={targetId === room.imposterId ? 'is-right' : ''}>
                {nameOf(voterId)} voted for {nameOf(targetId)}
                {targetId === room.imposterId ? <span className="tick" aria-label="correct"> ✓</span> : null}
              </li>
            ))}
          </ul>
          <Scoreboard players={room.players} notes={{ [room.imposterId]: 'imposter' }} />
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
