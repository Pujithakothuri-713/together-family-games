/**
 * Presentation catalogue for the four family games. Each game folder owns its screen.
 * `gameType` is the backend's room.gameType; null means the game is a preview only.
 */
export const GAMES = [
  {
    id: 'guess-who-did-it',
    gameType: 'GUESS_WHO',
    title: 'Guess Who Did It?',
    description:
      'Everyone anonymously submits a surprising personal truth. The others talk it over and guess who wrote each one.',
    art: 'game-guess.svg',
    alt: 'A magnifying glass resting over a handwritten mystery note',
    steps: [
      'Each person writes one surprising thing that is actually true.',
      'The stories are read with no names attached.',
      'Talk it through, then guess who did it.',
    ],
  },
  {
    id: 'who-knows-me-better',
    gameType: 'KNOWS_ME',
    title: 'Who Knows Me Better?',
    description:
      'One family member prepares questions about themselves. Everyone else competes to see who knows that person best.',
    art: 'game-knows.svg',
    alt: 'A stack of question cards beside a speech bubble',
    steps: [
      'Choose one person to be in the spotlight.',
      'They write 5–10 multiple-choice questions about themselves.',
      'Everyone else answers. Whoever knows them best wins the round.',
    ],
  },
  {
    id: 'who-is-that',
    gameType: 'WHO_IS_THAT',
    title: 'Who Is That?',
    description: 'Players try to name family members from old photographs.',
    art: 'game-photo.svg',
    alt: 'Two vintage photo frames and a small magnifying glass',
    steps: [
      'The host uploads old family photos and tags who is in each one.',
      'Everyone studies the faces and names who they think it is.',
      'The reveal shows the answers. Each correct name scores 10 points.',
    ],
  },
  {
    id: 'imposter',
    gameType: 'IMPOSTER',
    title: 'Imposter',
    description:
      'Everyone receives a secret word except the imposter. Players trade clues and try to find who is bluffing.',
    art: 'game-imposter.svg',
    alt: 'Secret word cards, one of them turned face down',
    steps: [
      'Everyone gets the same secret word, except the imposter.',
      'Each person gives one short clue without saying the word.',
      'Vote for who seems to be bluffing. Catch the imposter, or the imposter wins.',
    ],
  },
]

export function getGameById(gameId) {
  return GAMES.find((game) => game.id === gameId) ?? null
}

export function getGameByType(gameType) {
  return GAMES.find((game) => game.gameType && game.gameType === gameType) ?? null
}
