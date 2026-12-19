/**
 * Presentation catalogue for the four family games.
 * Round logic is not implemented. Each game folder owns its screen.
 */
export const GAMES = [
  {
    id: 'guess-who-did-it',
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
    title: 'Who Knows Me Better?',
    description:
      'One family member prepares questions about themselves. Everyone else competes to see who knows that person best.',
    art: 'game-knows.svg',
    alt: 'A stack of question cards beside a speech bubble',
    steps: [
      'Choose one person to be in the spotlight.',
      'They write a few questions only they should know.',
      'Everyone else answers. The closest score wins the round.',
    ],
  },
  {
    id: 'who-is-that',
    title: 'Who Is That?',
    description: 'Players try to name family members from old photographs.',
    art: 'game-photo.svg',
    alt: 'Two vintage photo frames and a small magnifying glass',
    steps: [
      'The host brings an old family photograph.',
      'Everyone studies the faces.',
      'Name who is in the picture before the reveal.',
    ],
  },
  {
    id: 'imposter',
    title: 'Imposter',
    description:
      'Everyone receives a secret word except the imposter. Players trade clues and try to find who is bluffing.',
    art: 'game-imposter.svg',
    alt: 'Secret word cards, one of them turned face down',
    steps: [
      'Everyone sees the same secret word. One person does not.',
      'Go around and offer a short clue.',
      'Vote for the person who seems to be pretending.',
    ],
  },
]

export function getGameById(gameId) {
  return GAMES.find((game) => game.id === gameId) ?? null
}
