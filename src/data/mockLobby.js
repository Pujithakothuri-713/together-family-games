/**
 * TEMPORARY MOCK DATA
 * Used only for the demo lobby. Replace with DynamoDB-backed player lists later.
 * Do not treat these IDs as a real backend contract.
 */
export const MOCK_ROOM_CODE = 'FAMLY7'

export const MOCK_PLAYERS = [
  { id: 'mock-host', nickname: 'Asha', isHost: true, avatarHue: 268 },
  { id: 'mock-2', nickname: 'Dev', isHost: false, avatarHue: 28 },
  { id: 'mock-3', nickname: 'Maya', isHost: false, avatarHue: 340 },
  { id: 'mock-4', nickname: 'Nani', isHost: false, avatarHue: 42 },
]

export function buildDemoPlayers(currentNickname, isHost) {
  const you = {
    id: 'local-you',
    nickname: currentNickname,
    isHost,
    avatarHue: 268,
    isYou: true,
  }

  if (isHost) {
    return [
      { ...you, id: 'mock-host' },
      ...MOCK_PLAYERS.filter((player) => !player.isHost).map((player) => ({
        ...player,
        isYou: false,
      })),
    ]
  }

  return [
    { ...MOCK_PLAYERS[0], isYou: false },
    you,
    ...MOCK_PLAYERS.slice(2).map((player) => ({ ...player, isYou: false })),
  ]
}

export function generateMockRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return code
}
