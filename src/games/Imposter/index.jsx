import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Button from '../../components/Button.jsx'
import Picture from '../../components/Picture.jsx'
import Shell from '../../components/Shell.jsx'
import { getGameById } from '../../data/games.js'
import { useGame } from '../../hooks/useGame.js'
import art from '../../assets/illustrations/game-imposter.svg'

const GAME_ID = 'imposter'
const ROUND_PHASES = new Set(['CLUE', 'VOTE', 'REVEAL'])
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
      <section className="ready-panel" aria-label="Your role">
        <p className="kicker">Your role</p>
        <h2>You are the imposter.</h2>
        <p className="note">
          {room.myWord
            ? `Your hint: ${room.myWord}. Blend in without knowing the real word.`
            : 'You don\u2019t know the secret word. Listen to the clues and blend in.'}
        </p>
      </section>
    ) : room.myRole === 'CIVILIAN' ? (
      <section className="ready-panel" aria-label="Your role">
        <p className="kicker">Your secret word</p>
        <h2>{room.myWord ?? '—'}</h2>
        <p className="note">Give clues that prove you know it, without giving it away.</p>
      </section>
    ) : null

  const clueList =
    room.clues.length > 0 ? (
      <ul className="steps">
        {room.clues.map((clue) => (
          <li key={clue.playerId}>
            <span>
              <strong>{clue.name || nameOf(clue.playerId)}:</strong> {clue.text}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="note">No clues yet.</p>
    )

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

          {/* LOBBY / not active: rules, then Start for the host */}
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
                  {room.players.length < MIN_PLAYERS ? (
                    <p className="note">
                      At least {MIN_PLAYERS} players are needed. Share the room code first.
                    </p>
                  ) : null}
                  <div className="form-actions">
                    <Button
                      onClick={() => runAction(startImposter)}
                      disabled={loading || room.players.length < MIN_PLAYERS}
                    >
                      {loading ? 'Dealing words…' : 'Deal the words'}
                    </Button>
                    <Button to="/lobby" variant="ghost">
                      Open lobby
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="ready-panel" role="status">
                  <p>Waiting for the host to deal the words.</p>
                  <Button to="/lobby" variant="ghost">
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
              <section className="ready-panel">
                <h2>Clues</h2>
                <p className="note">
                  {room.submittedCluePlayerIds.length} of {room.players.length} players have given a clue.
                </p>
                {clueList}
                {hasClued ? (
                  <p role="status">Your clue is in. Waiting for the others.</p>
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
                  <div className="form-actions">
                    <Button
                      onClick={() => runAction(startImposterVote)}
                      disabled={loading || room.clues.length === 0}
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
              <section className="ready-panel">
                <h2>Who is the imposter?</h2>
                {clueList}
                <p className="note">
                  {room.votedPlayerIds.length} of {room.players.length} players have voted.
                </p>
                {hasVoted ? (
                  <p role="status">
                    {room.myImposterVote
                      ? `You voted for ${nameOf(room.myImposterVote)}. Waiting for the reveal.`
                      : 'Your vote is in. Waiting for the reveal.'}
                  </p>
                ) : (
                  <form onSubmit={onSubmitVote}>
                    <ul className="option-list">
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
                      <Button type="submit" disabled={loading}>
                        {loading ? 'Voting…' : 'Cast vote'}
                      </Button>
                    </div>
                  </form>
                )}
                {isHost ? (
                  <div className="form-actions">
                    <Button onClick={() => runAction(revealImposter)} disabled={loading}>
                      {loading ? 'Revealing…' : 'Reveal the imposter'}
                    </Button>
                  </div>
                ) : null}
              </section>
            </>
          ) : null}

          {/* REVEAL: imposter, word, votes, scores */}
          {inRound && room.phase === 'REVEAL' ? (
            <section className="ready-panel">
              <h2>
                {room.imposterCaught
                  ? `Caught! ${nameOf(room.imposterId)} was the imposter.`
                  : `${nameOf(room.imposterId)} was the imposter, and got away with it.`}
              </h2>
              <p>
                The secret word was <strong>{room.secretWord ?? '—'}</strong>.
              </p>
              <p className="note">
                {room.accusedPlayerId
                  ? `Most votes went to ${nameOf(room.accusedPlayerId)}.`
                  : 'No one got the most votes.'}
              </p>
              <h2>Votes</h2>
              <ul>
                {Object.entries(room.imposterVotes).map(([voterId, targetId]) => (
                  <li key={voterId}>
                    {nameOf(voterId)} voted for {nameOf(targetId)}
                    {targetId === room.imposterId ? ' ✓' : ''}
                  </li>
                ))}
              </ul>
              <h2>Scores</h2>
              <ul>
                {[...room.players]
                  .sort((a, b) => b.score - a.score)
                  .map((player) => (
                    <li key={player.playerId}>
                      {player.name}: {player.score} points
                      {player.playerId === room.imposterId ? ' (imposter)' : ''}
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
