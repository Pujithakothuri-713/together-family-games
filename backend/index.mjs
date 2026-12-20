import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const s3Client = new S3Client({});

const TABLE_NAME = process.env.TABLE_NAME || "TogetherRooms";
const PHOTOS_BUCKET = process.env.PHOTOS_BUCKET || "together-family-games-photos";
const VOTING_DURATION_MS = 15 * 60 * 1000;
const ROOM_TTL_SECONDS = 24 * 60 * 60;
const ALLOWED_IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const WORD_BANKS = {
  GENERAL: [
    ["Beach", "Resort"],
    ["Airport", "Passport"],
    ["Library", "Bookmark"],
    ["Coffee", "Espresso"],
    ["Cinema", "Popcorn"],
    ["Camping", "Lantern"],
  ],
  FOOD: [
    ["Pizza", "Calzone"],
    ["Biryani", "Pulao"],
    ["Waffle", "Pancake"],
    ["Sushi", "Ramen"],
  ],
};

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "OPTIONS,POST",
  "Access-Control-Allow-Headers": "Content-Type",
};

const jsonResponse = (statusCode, payload) => ({
  statusCode,
  headers: CORS_HEADERS,
  body: JSON.stringify({
    serverTime: Date.now(),
    ...payload,
  }),
});

const errorResponse = (statusCode, code, message, extra = {}) =>
  jsonResponse(statusCode, {
    error: message,
    code,
    ...extra,
  });

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const generateCode = (length = 4) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

const createPlayerIdentity = (name, isHost = false) => {
  const playerId = `p_${crypto.randomUUID()}`;
  const playerToken = `tok_${crypto.randomUUID()}`;
  return {
    playerId,
    playerToken,
    record: {
      playerId,
      name,
      score: 0,
      isHost,
      tokenHash: hashToken(playerToken),
    },
  };
};

const authenticatePlayer = (room, token) => {
  if (!token || typeof token !== "string") return null;
  const candidateHash = hashToken(token.trim());
  const players = room.players || [];
  return (
    players.find(
      (p) =>
        typeof p.tokenHash === "string" &&
        p.tokenHash.length === candidateHash.length &&
        crypto.timingSafeEqual(
          Buffer.from(p.tokenHash, "hex"),
          Buffer.from(candidateHash, "hex")
        )
    ) || null
  );
};

const isSafeHttpUrl = (value) => {
  try {
    const parsed = new URL(String(value || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

const sanitizeRoomForCaller = (room, caller) => {
  const gameType = room.gameType || "GUESS_WHO";
  const phase = room.phase;
  const isReveal = phase === "REVEAL";
  const callerId = caller?.playerId;

  const publicPlayers = (room.players || []).map((p) => ({
    playerId: p.playerId,
    name: p.name,
    score: p.score ?? 0,
    isHost: Boolean(p.isHost),
  }));

  const rawConfessions = room.confessions || [];
  const myConfessionSubmitted = Boolean(
    callerId && rawConfessions.some((c) => c.authorId === callerId)
  );

  const confessions = rawConfessions.map((c) => {
    const isMine = Boolean(callerId && c.authorId === callerId);
    if (isReveal) {
      return {
        id: c.id,
        text: c.text,
        authorId: c.authorId,
        author: c.author,
        isMine,
      };
    }
    return {
      id: c.id,
      text: phase === "VOTE" ? c.text : undefined,
      submitted: true,
      isMine,
    };
  });

  const allGuesses = room.guesses || {};
  const callerGuesses = callerId ? allGuesses[callerId] || {} : {};

  const rawQuestions = room.questions || [];
  const questions =
    phase === "QUESTIONS"
      ? []
      : rawQuestions.map((q) =>
          isReveal
            ? {
                id: q.id,
                prompt: q.prompt,
                options: q.options,
                correctIndex: q.correctIndex,
              }
            : {
                id: q.id,
                prompt: q.prompt,
                options: q.options,
              }
        );

  const allAnswers = room.answers || {};
  const callerAnswers = callerId ? allAnswers[callerId] || {} : {};

  const imp = room.imposterState || null;
  const isImposterCaller = Boolean(callerId && imp?.imposterId === callerId);
  const imposterClues = imp?.clues || [];
  const imposterVotes = imp?.votes || {};

  const rawPhotos = room.photos || [];
  const photos = rawPhotos.map((photo) =>
    isReveal
      ? {
          id: photo.id,
          imageUrl: photo.imageUrl,
          options: photo.options || [],
          answerName: photo.answerName,
        }
      : {
          id: photo.id,
          imageUrl: photo.imageUrl,
          options: photo.options || [],
        }
  );
  const allPhotoGuesses = room.photoGuesses || {};
  const callerPhotoGuesses = callerId ? allPhotoGuesses[callerId] || {} : {};

  return {
    roomCode: room.roomCode,
    gameType,
    hostId: room.hostId,
    hostName: room.hostName,
    phase,
    round: room.round ?? 1,
    voteEndsAt: room.voteEndsAt ?? null,
    revision: room.revision ?? 0,
    players: publicPlayers,
    confessionsCount: rawConfessions.length,
    myConfessionSubmitted,
    confessions: phase === "SUBMIT" ? [] : confessions,
    myGuesses: callerGuesses,
    guesses: gameType === "GUESS_WHO" && isReveal ? allGuesses : undefined,
    spotlightPlayerId: room.spotlightPlayerId ?? null,
    questionsCount: rawQuestions.length,
    questions,
    answeredPlayerIds: Object.keys(allAnswers),
    myAnswers: callerAnswers,
    answers: gameType === "KNOWS_ME" && isReveal ? allAnswers : undefined,
    imposter:
      gameType === "IMPOSTER" && imp
        ? {
            category: imp.category,
            myRole: isImposterCaller ? "IMPOSTER" : "CIVILIAN",
            myWord: isImposterCaller ? null : imp.secretWord,
            clues: imposterClues,
            submittedCluePlayerIds: imposterClues.map((c) => c.playerId),
            votedPlayerIds: Object.keys(imposterVotes),
            myImposterVote: callerId ? imposterVotes[callerId] ?? null : null,
            imposterId: isReveal ? imp.imposterId : undefined,
            secretWord: isReveal ? imp.secretWord : undefined,
            accusedPlayerId: isReveal ? imp.accusedPlayerId ?? null : undefined,
            imposterCaught: isReveal ? Boolean(imp.imposterCaught) : undefined,
            imposterVotes: isReveal ? imposterVotes : undefined,
          }
        : undefined,
    photosCount: rawPhotos.length,
    photos: gameType === "WHO_IS_THAT" ? photos : undefined,
    photoGuessedPlayerIds: Object.keys(allPhotoGuesses),
    myPhotoGuesses: callerPhotoGuesses,
    photoGuesses: gameType === "WHO_IS_THAT" && isReveal ? allPhotoGuesses : undefined,
  };
};

const saveRoomWithRevision = async (room, expectedRevision) => {
  const nextRoom = {
    ...room,
    revision: expectedRevision + 1,
    expiresAt: Math.floor(Date.now() / 1000) + ROOM_TTL_SECONDS,
  };
  try {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: nextRoom,
        ConditionExpression: "attribute_exists(roomCode) AND #rev = :expectedRev",
        ExpressionAttributeNames: { "#rev": "revision" },
        ExpressionAttributeValues: { ":expectedRev": expectedRevision },
      })
    );
    return nextRoom;
  } catch (err) {
    if (err?.name === "ConditionalCheckFailedException") {
      return null;
    }
    throw err;
  }
};

export const handler = async (event) => {
  const method =
    event?.requestContext?.http?.method || event?.httpMethod || "POST";
  if (method === "OPTIONS") {
    return jsonResponse(200, { ok: true });
  }

  let rawBody = event?.body || "{}";
  if (event?.isBase64Encoded) {
    rawBody = Buffer.from(rawBody, "base64").toString("utf-8");
  }

  let data;
  try {
    data = typeof rawBody === "string" ? JSON.parse(rawBody) : rawBody;
  } catch {
    return errorResponse(400, "INVALID_JSON", "Invalid JSON body");
  }

  const action = data?.action;
  const roomCode = String(data?.roomCode || "").trim().toUpperCase();
  const playerToken = data?.playerToken;

  if (action === "createRoom") {
    const hostName = String(data?.hostName || "Host").trim();
    const gameType = String(data?.gameType || "GUESS_WHO").trim().toUpperCase();
    if (!hostName) {
      return errorResponse(400, "INVALID_INPUT", "hostName is required");
    }

    const hostIdentity = createPlayerIdentity(hostName, true);
    let code = "";
    for (let i = 0; i < 10; i += 1) {
      const candidate = generateCode();
      const existing = await docClient.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { roomCode: candidate } })
      );
      if (!existing.Item) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      return errorResponse(503, "ROOM_CODE_EXHAUSTED", "Could not allocate room code");
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const room = {
      roomCode: code,
      gameType,
      hostId: hostIdentity.playerId,
      hostName,
      phase: "LOBBY",
      round: 1,
      voteEndsAt: null,
      scoredAt: null,
      knowsMeScoredAt: null,
      imposterScoredAt: null,
      whoIsThatScoredAt: null,
      revision: 1,
      expiresAt: nowSec + ROOM_TTL_SECONDS,
      players: [hostIdentity.record],
      confessions: [],
      guesses: {},
      spotlightPlayerId: null,
      questions: [],
      answers: {},
      imposterState: null,
      photos: [],
      photoGuesses: {},
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: room,
        ConditionExpression: "attribute_not_exists(roomCode)",
      })
    );

    return jsonResponse(200, {
      roomCode: code,
      playerId: hostIdentity.playerId,
      playerToken: hostIdentity.playerToken,
      room: sanitizeRoomForCaller(room, hostIdentity.record),
    });
  }

  if (!roomCode) {
    return errorResponse(400, "MISSING_ROOM_CODE", "roomCode is required");
  }

  const existingRes = await docClient.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { roomCode } })
  );
  const room = existingRes.Item;
  if (!room) {
    return errorResponse(404, "ROOM_NOT_FOUND", "Room not found");
  }

  if (action === "joinRoom") {
    if (room.phase !== "LOBBY") {
      return errorResponse(409, "INVALID_PHASE", `Cannot joinRoom when phase is ${room.phase}`);
    }
    const playerName = String(data?.playerName || "").trim();
    if (!playerName) {
      return errorResponse(400, "INVALID_INPUT", "playerName is required");
    }
    const players = [...(room.players || [])];
    if (players.some((p) => p.name.toLowerCase() === playerName.toLowerCase())) {
      return errorResponse(409, "NAME_TAKEN", "Player name is already in use");
    }

    const identity = createPlayerIdentity(playerName, false);
    players.push(identity.record);
    const updated = await saveRoomWithRevision(
      { ...room, players },
      room.revision ?? 0
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent room update; please retry", {
        retryable: true,
      });
    }

    return jsonResponse(200, {
      playerId: identity.playerId,
      playerToken: identity.playerToken,
      room: sanitizeRoomForCaller(updated, identity.record),
    });
  }

  const caller = authenticatePlayer(room, playerToken);
  if (!caller) {
    return errorResponse(401, "UNAUTHORIZED", "Valid playerToken is required");
  }

  if (action === "getRoom") {
    return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
  }

  const isHost = caller.playerId === room.hostId;
  const expectedRev = room.revision ?? 0;

  if (action === "startGame") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can start the game");
    if (room.phase !== "LOBBY") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const updated = await saveRoomWithRevision({ ...room, phase: "SUBMIT", voteEndsAt: null }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitConfession") {
    if (room.phase !== "SUBMIT") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const text = String(data?.text || "").trim();
    if (!text) return errorResponse(400, "INVALID_INPUT", "text is required");
    const confessions = [...(room.confessions || [])];
    if (confessions.some((c) => c.authorId === caller.playerId)) {
      return errorResponse(409, "DUPLICATE_SUBMISSION", "Already submitted");
    }
    confessions.push({ id: `c_${crypto.randomUUID()}`, authorId: caller.playerId, author: caller.name, text });
    const updated = await saveRoomWithRevision({ ...room, confessions }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startVoting") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can start voting");
    if (room.phase !== "SUBMIT") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    if ((room.confessions || []).length === 0) return errorResponse(409, "NO_CONFESSIONS", "No confessions");
    const updated = await saveRoomWithRevision(
      { ...room, phase: "VOTE", voteEndsAt: Date.now() + VOTING_DURATION_MS },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitGuesses") {
    if (room.phase !== "VOTE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const guessesInput = data?.guesses;
    if (!guessesInput || typeof guessesInput !== "object" || Array.isArray(guessesInput)) {
      return errorResponse(400, "INVALID_INPUT", "guesses object is required");
    }
    const confById = new Map((room.confessions || []).map((c) => [c.id, c]));
    const validPlayerIds = new Set((room.players || []).map((p) => p.playerId));
    const sanitizedGuesses = {};
    for (const [confId, targetPlayerId] of Object.entries(guessesInput)) {
      const conf = confById.get(confId);
      if (!conf || !validPlayerIds.has(targetPlayerId) || conf.authorId === caller.playerId) {
        return errorResponse(400, "INVALID_GUESS", "Invalid guess");
      }
      sanitizedGuesses[confId] = targetPlayerId;
    }
    const updated = await saveRoomWithRevision(
      { ...room, guesses: { ...(room.guesses || {}), [caller.playerId]: sanitizedGuesses } },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealAndScore") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can reveal scores");
    if (room.phase === "REVEAL" && room.scoredAt) return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    if (room.phase !== "VOTE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const confMap = new Map((room.confessions || []).map((c) => [c.id, c.authorId]));
    const scores = new Map((room.players || []).map((p) => [p.playerId, 0]));
    for (const [voterId, playerGuesses] of Object.entries(room.guesses || {})) {
      if (!scores.has(voterId)) continue;
      for (const [confId, guessedAuthorId] of Object.entries(playerGuesses || {})) {
        if (confMap.get(confId) === guessedAuthorId) {
          scores.set(voterId, (scores.get(voterId) || 0) + 10);
        }
      }
    }
    const updatedPlayers = (room.players || []).map((p) => ({ ...p, score: scores.get(p.playerId) ?? 0 }));
    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", scoredAt: Date.now() },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "setSpotlight") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Host only");
    const spotlightPlayerId = String(data?.spotlightPlayerId || "").trim();
    if (!(room.players || []).some((p) => p.playerId === spotlightPlayerId)) {
      return errorResponse(400, "INVALID_PLAYER", "Invalid spotlightPlayerId");
    }
    const updated = await saveRoomWithRevision({ ...room, gameType: "KNOWS_ME", spotlightPlayerId }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startQuestions") {
    if (!isHost || room.phase !== "LOBBY") return errorResponse(409, "INVALID_PHASE", "Invalid state");
    const spotlightPlayerId = String(data?.spotlightPlayerId || room.spotlightPlayerId || "").trim();
    if (!(room.players || []).some((p) => p.playerId === spotlightPlayerId)) {
      return errorResponse(400, "MISSING_SPOTLIGHT", "Valid spotlightPlayerId required");
    }
    const updated = await saveRoomWithRevision(
      { ...room, gameType: "KNOWS_ME", spotlightPlayerId, phase: "QUESTIONS", questions: [], answers: {}, knowsMeScoredAt: null },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitQuestions") {
    if (room.phase !== "QUESTIONS" || caller.playerId !== room.spotlightPlayerId) {
      return errorResponse(403, "FORBIDDEN", "Only spotlight player in QUESTIONS phase");
    }
    const inputQuestions = data?.questions;
    if (!Array.isArray(inputQuestions) || inputQuestions.length < 5 || inputQuestions.length > 10) {
      return errorResponse(400, "INVALID_QUESTIONS_COUNT", "Must submit 5 to 10 questions");
    }
    const sanitizedQuestions = inputQuestions.map((q) => ({
      id: `q_${crypto.randomUUID()}`,
      prompt: String(q?.prompt || "").trim(),
      options: (q?.options || []).map((opt) => String(opt || "").trim()).filter(Boolean),
      correctIndex: Number(q?.correctIndex),
    }));
    const updated = await saveRoomWithRevision(
      { ...room, gameType: "KNOWS_ME", questions: sanitizedQuestions, answers: {}, knowsMeScoredAt: null, phase: "ANSWER" },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitAnswers") {
    if (room.phase !== "ANSWER" || caller.playerId === room.spotlightPlayerId) {
      return errorResponse(403, "FORBIDDEN", "Invalid answer submission");
    }
    const answers = { ...(room.answers || {}), [caller.playerId]: data?.answers || {} };
    const updated = await saveRoomWithRevision({ ...room, answers }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealKnowsMe") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Host only");
    if (room.phase === "REVEAL" && room.knowsMeScoredAt) return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    if (room.phase !== "ANSWER") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const correctMap = new Map((room.questions || []).map((q) => [q.id, q.correctIndex]));
    const scores = new Map((room.players || []).map((p) => [p.playerId, 0]));
    for (const [playerId, playerAnswers] of Object.entries(room.answers || {})) {
      if (playerId === room.spotlightPlayerId || !scores.has(playerId)) continue;
      let points = 0;
      for (const [questionId, chosenIdx] of Object.entries(playerAnswers || {})) {
        if (correctMap.get(questionId) === chosenIdx) points += 10;
      }
      scores.set(playerId, points);
    }
    const updatedPlayers = (room.players || []).map((p) => ({ ...p, score: scores.get(p.playerId) ?? 0 }));
    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", knowsMeScoredAt: Date.now() },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startImposter") {
    if (!isHost || room.phase !== "LOBBY") return errorResponse(409, "INVALID_PHASE", "Invalid state");
    const players = room.players || [];
    if (players.length < 3) return errorResponse(409, "MIN_PLAYERS", "Imposter requires at least 3 players");
    const requestedCat = String(data?.category || "GENERAL").trim().toUpperCase();
    const category = WORD_BANKS[requestedCat] ? requestedCat : "GENERAL";
    const bank = WORD_BANKS[category];
    const [secretWord] = bank[Math.floor(Math.random() * bank.length)];
    const imposter = players[Math.floor(Math.random() * players.length)];
    const updated = await saveRoomWithRevision(
      {
        ...room,
        gameType: "IMPOSTER",
        phase: "CLUE",
        voteEndsAt: null,
        imposterScoredAt: null,
        imposterState: { category, secretWord, imposterId: imposter.playerId, clues: [], votes: {}, accusedPlayerId: null, imposterCaught: false },
      },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitClue") {
    if ((room.gameType || "GUESS_WHO") !== "IMPOSTER" || room.phase !== "CLUE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const text = String(data?.text || "").trim();
    if (!text) return errorResponse(400, "INVALID_INPUT", "text is required");
    const imp = room.imposterState;
    const clues = [...(imp?.clues || [])];
    if (clues.some((c) => c.playerId === caller.playerId)) return errorResponse(409, "DUPLICATE_SUBMISSION", "Already submitted");
    clues.push({ playerId: caller.playerId, name: caller.name, text });
    const updated = await saveRoomWithRevision({ ...room, imposterState: { ...imp, clues } }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startImposterVote") {
    if (!isHost || room.phase !== "CLUE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    if ((room.imposterState?.clues || []).length === 0) return errorResponse(409, "NO_CLUES", "No clues");
    const updated = await saveRoomWithRevision({ ...room, phase: "VOTE", voteEndsAt: Date.now() + VOTING_DURATION_MS }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitImposterVote") {
    if (room.phase !== "VOTE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const targetPlayerId = String(data?.targetPlayerId || "").trim();
    if (targetPlayerId === caller.playerId) return errorResponse(400, "SELF_VOTE_FORBIDDEN", "Cannot vote for self");
    const imp = room.imposterState;
    const votes = { ...(imp?.votes || {}), [caller.playerId]: targetPlayerId };
    const updated = await saveRoomWithRevision({ ...room, imposterState: { ...imp, votes } }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealImposter") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Host only");
    if (room.phase === "REVEAL" && room.imposterScoredAt) return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    if (room.phase !== "VOTE") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const imp = room.imposterState;
    const votes = imp?.votes || {};
    const tally = new Map();
    for (const targetId of Object.values(votes)) tally.set(targetId, (tally.get(targetId) || 0) + 1);
    let topCount = 0;
    let accusedPlayerId = null;
    let tie = false;
    for (const [targetId, count] of tally.entries()) {
      if (count > topCount) { topCount = count; accusedPlayerId = targetId; tie = false; }
      else if (count === topCount) tie = true;
    }
    if (tie) accusedPlayerId = null;
    const imposterCaught = Boolean(accusedPlayerId && accusedPlayerId === imp.imposterId);
    const scores = new Map((room.players || []).map((p) => [p.playerId, 0]));
    if (imposterCaught) {
      for (const [voterId, targetId] of Object.entries(votes)) {
        if (targetId === imp.imposterId && voterId !== imp.imposterId && scores.has(voterId)) {
          scores.set(voterId, (scores.get(voterId) || 0) + 10);
        }
      }
    } else if (scores.has(imp.imposterId)) {
      scores.set(imp.imposterId, 20);
    }
    const updatedPlayers = (room.players || []).map((p) => ({ ...p, score: scores.get(p.playerId) ?? 0 }));
    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", imposterScoredAt: Date.now(), imposterState: { ...imp, accusedPlayerId, imposterCaught } },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startWhoIsThat") {
    if (!isHost || room.phase !== "LOBBY") return errorResponse(409, "INVALID_PHASE", "Invalid state");
    const updated = await saveRoomWithRevision(
      { ...room, gameType: "WHO_IS_THAT", phase: "UPLOAD", voteEndsAt: null, photos: [], photoGuesses: {}, whoIsThatScoredAt: null },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "getUploadUrl") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can upload photos");
    if ((room.gameType || "GUESS_WHO") !== "WHO_IS_THAT" || room.phase !== "UPLOAD") {
      return errorResponse(409, "INVALID_PHASE", "Upload URLs are only available in UPLOAD phase");
    }
    const contentType = String(data?.contentType || "image/jpeg").trim().toLowerCase();
    const ext = ALLOWED_IMAGE_TYPES.get(contentType);
    if (!ext) return errorResponse(400, "INVALID_CONTENT_TYPE", "Supported types: jpeg, png, webp");

    const key = `rooms/${roomCode}/${crypto.randomUUID()}.${ext}`;
    const uploadUrl = await getSignedUrl(
      s3Client,
      new PutObjectCommand({ Bucket: PHOTOS_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: 300 }
    );
    const viewUrl = await getSignedUrl(
      s3Client,
      new GetObjectCommand({ Bucket: PHOTOS_BUCKET, Key: key }),
      { expiresIn: 86400 }
    );
    return jsonResponse(200, { key, uploadUrl, viewUrl });
  }

  if (action === "addPhoto") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can add photos");
    if ((room.gameType || "GUESS_WHO") !== "WHO_IS_THAT" || room.phase !== "UPLOAD") {
      return errorResponse(409, "INVALID_PHASE", "Photos can only be added in UPLOAD phase");
    }
    const imageUrl = String(data?.imageUrl || "").trim();
    const answerName = String(data?.answerName || "").trim();
    if (!isSafeHttpUrl(imageUrl) || !answerName) {
      return errorResponse(400, "INVALID_INPUT", "Valid https imageUrl and answerName are required");
    }
    const options = Array.isArray(data?.options)
      ? data.options.map((opt) => String(opt || "").trim()).filter(Boolean)
      : [];
    const photos = [
      ...(room.photos || []),
      { id: `ph_${crypto.randomUUID()}`, imageUrl, answerName, options },
    ];
    const updated = await saveRoomWithRevision({ ...room, photos }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startPhotoGuess") {
    if (!isHost || room.phase !== "UPLOAD") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    if ((room.photos || []).length === 0) return errorResponse(409, "NO_PHOTOS", "Add at least 1 photo first");
    const updated = await saveRoomWithRevision({ ...room, phase: "GUESS" }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitPhotoGuesses") {
    if ((room.gameType || "GUESS_WHO") !== "WHO_IS_THAT" || room.phase !== "GUESS") {
      return errorResponse(409, "INVALID_PHASE", "Photo guesses are only allowed in GUESS phase");
    }
    if (isHost) return errorResponse(403, "FORBIDDEN", "Host cannot guess their own photos");
    const guessesInput = data?.guesses;
    if (!guessesInput || typeof guessesInput !== "object" || Array.isArray(guessesInput)) {
      return errorResponse(400, "INVALID_INPUT", "guesses object is required");
    }
    const photoIds = new Set((room.photos || []).map((p) => p.id));
    const sanitized = {};
    for (const [photoId, guess] of Object.entries(guessesInput)) {
      if (photoIds.has(photoId)) sanitized[photoId] = String(guess || "").trim();
    }
    const photoGuesses = { ...(room.photoGuesses || {}), [caller.playerId]: sanitized };
    const updated = await saveRoomWithRevision({ ...room, photoGuesses }, expectedRev);
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealWhoIsThat") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Host only");
    if (room.phase === "REVEAL" && room.whoIsThatScoredAt) {
      return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    }
    if (room.phase !== "GUESS") return errorResponse(409, "INVALID_PHASE", "Invalid phase");
    const answerMap = new Map(
      (room.photos || []).map((p) => [p.id, String(p.answerName || "").trim().toLowerCase()])
    );
    const scores = new Map((room.players || []).map((p) => [p.playerId, 0]));
    for (const [playerId, playerGuesses] of Object.entries(room.photoGuesses || {})) {
      if (playerId === room.hostId || !scores.has(playerId)) continue;
      let points = 0;
      for (const [photoId, guess] of Object.entries(playerGuesses || {})) {
        if (answerMap.get(photoId) && answerMap.get(photoId) === String(guess || "").trim().toLowerCase()) {
          points += 10;
        }
      }
      scores.set(playerId, points);
    }
    const updatedPlayers = (room.players || []).map((p) => ({ ...p, score: scores.get(p.playerId) ?? 0 }));
    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", whoIsThatScoredAt: Date.now() },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "resetRoom" || action === "playAgain") {
    if (!isHost) return errorResponse(403, "FORBIDDEN", "Only the host can reset the room");
    const nextGameType = data?.gameType
      ? String(data.gameType).trim().toUpperCase()
      : room.gameType || "GUESS_WHO";
    const resetPlayers = (room.players || []).map((p) => ({ ...p, score: 0 }));
    const updated = await saveRoomWithRevision(
      {
        ...room,
        gameType: nextGameType,
        phase: "LOBBY",
        round: (room.round ?? 1) + 1,
        voteEndsAt: null,
        scoredAt: null,
        knowsMeScoredAt: null,
        imposterScoredAt: null,
        whoIsThatScoredAt: null,
        players: resetPlayers,
        confessions: [],
        guesses: {},
        spotlightPlayerId: null,
        questions: [],
        answers: {},
        imposterState: null,
        photos: [],
        photoGuesses: {},
      },
      expectedRev
    );
    if (!updated) return errorResponse(409, "CONFLICT_RETRY", "Retry", { retryable: true });
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  return errorResponse(400, "UNKNOWN_ACTION", `Unknown action: ${action}`);
};
