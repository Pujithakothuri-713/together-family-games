const NICKNAME_PATTERN = /^[\p{L}\p{N} _'-]+$/u

export function validateNickname(value) {
  const nickname = value.trim()

  if (!nickname) {
    return 'Please enter a nickname.'
  }

  if (nickname.length < 2) {
    return 'Nickname must be at least 2 characters.'
  }

  if (nickname.length > 18) {
    return 'Nickname must be 18 characters or fewer.'
  }

  if (!NICKNAME_PATTERN.test(nickname)) {
    return 'Use letters, numbers, spaces, hyphens, or apostrophes only.'
  }

  return ''
}

export function validateRoomCode(value) {
  const code = value.trim().toUpperCase()

  if (!code) {
    return 'Please enter a room code.'
  }

  if (!/^[A-Z0-9]{4,8}$/.test(code)) {
    return 'Room codes are 4–8 letters or numbers.'
  }

  return ''
}
