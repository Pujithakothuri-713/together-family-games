import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME || "TogetherRooms";
const VOTING_DURATION_MS = 15 * 60 * 1000;
const ROOM_TTL_SECONDS = 24 * 60 * 1000 * 0 ? 0 : 24 * 60 * 60;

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
      revision: 1,
      expiresAt: nowSec + ROOM_TTL_SECONDS,
      players: [hostIdentity.record],
      confessions: [],
      guesses: {},
      spotlightPlayerId: null,
      questions: [],
      answers: {},
      imposterState: null,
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
      return errorResponse(
        409,
        "INVALID_PHASE",
        `Cannot joinRoom when phase is ${room.phase}`
      );
    }
    const playerName = String(data?.playerName || "").trim();
    if (!playerName) {
      return errorResponse(400, "INVALID_INPUT", "playerName is required");
    }
    const players = [...(room.players || [])];
    if (
      players.some((p) => p.name.toLowerCase() === playerName.toLowerCase())
    ) {
      return errorResponse(409, "NAME_TAKEN", "Player name is already in use");
    }

    const identity = createPlayerIdentity(playerName, false);
    players.push(identity.record);
    const expectedRev = room.revision ?? 0;
    const updated = await saveRoomWithRevision(
      { ...room, players },
      expectedRev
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
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can start the game");
    }
    if (room.phase !== "LOBBY") {
      return errorResponse(409, "INVALID_PHASE", `Cannot startGame from phase ${room.phase}`);
    }
    const updated = await saveRoomWithRevision(
      { ...room, phase: "SUBMIT", voteEndsAt: null },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitConfession") {
    if (room.phase !== "SUBMIT") {
      return errorResponse(409, "INVALID_PHASE", "Confessions are only allowed in SUBMIT phase");
    }
    const text = String(data?.text || "").trim();
    if (!text) {
      return errorResponse(400, "INVALID_INPUT", "text is required");
    }
    const confessions = [...(room.confessions || [])];
    if (confessions.some((c) => c.authorId === caller.playerId)) {
      return errorResponse(409, "DUPLICATE_SUBMISSION", "Already submitted for this round");
    }
    confessions.push({
      id: `c_${crypto.randomUUID()}`,
      authorId: caller.playerId,
      author: caller.name,
      text,
    });
    const updated = await saveRoomWithRevision({ ...room, confessions }, expectedRev);
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startVoting") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can start voting");
    }
    if (room.phase !== "SUBMIT") {
      return errorResponse(409, "INVALID_PHASE", `Cannot startVoting from phase ${room.phase}`);
    }
    if ((room.confessions || []).length === 0) {
      return errorResponse(409, "NO_CONFESSIONS", "Cannot start voting with 0 confessions");
    }
    const voteEndsAt = Date.now() + VOTING_DURATION_MS;
    const updated = await saveRoomWithRevision(
      { ...room, phase: "VOTE", voteEndsAt },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitGuesses") {
    if (room.phase !== "VOTE") {
      return errorResponse(409, "INVALID_PHASE", "Guesses are only allowed in VOTE phase");
    }
    if (room.voteEndsAt && Date.now() > room.voteEndsAt) {
      return errorResponse(409, "VOTING_CLOSED", "Voting period has expired");
    }
    const guessesInput = data?.guesses;
    if (!guessesInput || typeof guessesInput !== "object" || Array.isArray(guessesInput)) {
      return errorResponse(400, "INVALID_INPUT", "guesses object is required");
    }

    const confById = new Map((room.confessions || []).map((c) => [c.id, c]));
    const validPlayerIds = new Set((room.players || []).map((p) => p.playerId));
    const sanitizedGuesses = {};

    for (const [confId, targetPlayerId] of Object.entries(guessesInput)) {
      const conf = confById.get(confId);
      if (!conf) {
        return errorResponse(400, "INVALID_GUESS", `Unknown confession id: ${confId}`);
      }
      if (!validPlayerIds.has(targetPlayerId)) {
        return errorResponse(400, "INVALID_GUESS", "Invalid target playerId");
      }
      if (conf.authorId === caller.playerId) {
        return errorResponse(400, "SELF_GUESS_FORBIDDEN", "Cannot guess your own confession");
      }
      sanitizedGuesses[confId] = targetPlayerId;
    }

    const guesses = { ...(room.guesses || {}), [caller.playerId]: sanitizedGuesses };
    const updated = await saveRoomWithRevision({ ...room, guesses }, expectedRev);
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealAndScore") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can reveal scores");
    }
    if (room.phase === "REVEAL" && room.scoredAt) {
      return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    }
    if (room.phase !== "VOTE") {
      return errorResponse(409, "INVALID_PHASE", `Cannot revealAndScore from phase ${room.phase}`);
    }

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

    const updatedPlayers = (room.players || []).map((p) => ({
      ...p,
      score: scores.get(p.playerId) ?? 0,
    }));

    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", scoredAt: Date.now() },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "setSpotlight") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can select the spotlight player");
    }
    if (room.phase !== "LOBBY" && room.phase !== "QUESTIONS") {
      return errorResponse(409, "INVALID_PHASE", `Cannot setSpotlight when phase is ${room.phase}`);
    }
    const spotlightPlayerId = String(data?.spotlightPlayerId || "").trim();
    if (!(room.players || []).some((p) => p.playerId === spotlightPlayerId)) {
      return errorResponse(400, "INVALID_PLAYER", "spotlightPlayerId must be in the room");
    }
    const updated = await saveRoomWithRevision(
      { ...room, gameType: "KNOWS_ME", spotlightPlayerId },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startQuestions") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can start questions");
    }
    if (room.phase !== "LOBBY") {
      return errorResponse(409, "INVALID_PHASE", `Cannot startQuestions from phase ${room.phase}`);
    }
    const spotlightPlayerId = String(
      data?.spotlightPlayerId || room.spotlightPlayerId || ""
    ).trim();
    if (!(room.players || []).some((p) => p.playerId === spotlightPlayerId)) {
      return errorResponse(400, "MISSING_SPOTLIGHT", "Valid spotlightPlayerId is required");
    }
    const updated = await saveRoomWithRevision(
      {
        ...room,
        gameType: "KNOWS_ME",
        spotlightPlayerId,
        phase: "QUESTIONS",
        voteEndsAt: null,
        questions: [],
        answers: {},
        knowsMeScoredAt: null,
      },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitQuestions") {
    if (room.phase !== "QUESTIONS") {
      return errorResponse(409, "INVALID_PHASE", "Questions can only be submitted in QUESTIONS phase");
    }
    if (caller.playerId !== room.spotlightPlayerId) {
      return errorResponse(403, "FORBIDDEN", "Only the spotlight player can submit questions");
    }
    const inputQuestions = data?.questions;
    if (!Array.isArray(inputQuestions) || inputQuestions.length < 5 || inputQuestions.length > 10) {
      return errorResponse(400, "INVALID_QUESTIONS_COUNT", "Must submit 5 to 10 questions");
    }
    const sanitizedQuestions = [];
    for (const q of inputQuestions) {
      const prompt = String(q?.prompt || "").trim();
      const options = Array.isArray(q?.options)
        ? q.options.map((opt) => String(opt || "").trim()).filter(Boolean)
        : [];
      const correctIndex = Number(q?.correctIndex);
      if (!prompt || options.length < 2 || options.length > 6) {
        return errorResponse(400, "INVALID_QUESTION", "Invalid prompt or options count");
      }
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
        return errorResponse(400, "INVALID_CORRECT_INDEX", "Invalid correctIndex");
      }
      sanitizedQuestions.push({
        id: `q_${crypto.randomUUID()}`,
        prompt,
        options,
        correctIndex,
      });
    }
    const updated = await saveRoomWithRevision(
      {
        ...room,
        gameType: "KNOWS_ME",
        questions: sanitizedQuestions,
        answers: {},
        knowsMeScoredAt: null,
        phase: "ANSWER",
      },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitAnswers") {
    if (room.phase !== "ANSWER") {
      return errorResponse(409, "INVALID_PHASE", "Answers can only be submitted in ANSWER phase");
    }
    if (caller.playerId === room.spotlightPlayerId) {
      return errorResponse(403, "FORBIDDEN", "Spotlight player cannot answer own questions");
    }
    const answersInput = data?.answers;
    if (!answersInput || typeof answersInput !== "object" || Array.isArray(answersInput)) {
      return errorResponse(400, "INVALID_INPUT", "answers object is required");
    }
    const qMap = new Map((room.questions || []).map((q) => [q.id, q]));
    const sanitizedAnswers = {};
    for (const [questionId, optionIndex] of Object.entries(answersInput)) {
      const q = qMap.get(questionId);
      const idx = Number(optionIndex);
      if (!q || !Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
        return errorResponse(400, "INVALID_ANSWER", "Invalid questionId or optionIndex");
      }
      sanitizedAnswers[questionId] = idx;
    }
    const answers = { ...(room.answers || {}), [caller.playerId]: sanitizedAnswers };
    const updated = await saveRoomWithRevision({ ...room, answers }, expectedRev);
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealKnowsMe") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can reveal scores");
    }
    if (room.phase === "REVEAL" && room.knowsMeScoredAt) {
      return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    }
    if (room.phase !== "ANSWER") {
      return errorResponse(409, "INVALID_PHASE", `Cannot revealKnowsMe from phase ${room.phase}`);
    }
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
    const updatedPlayers = (room.players || []).map((p) => ({
      ...p,
      score: scores.get(p.playerId) ?? 0,
    }));
    const updated = await saveRoomWithRevision(
      { ...room, players: updatedPlayers, phase: "REVEAL", knowsMeScoredAt: Date.now() },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startImposter") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can start Imposter");
    }
    if (room.phase !== "LOBBY") {
      return errorResponse(409, "INVALID_PHASE", `Cannot startImposter from phase ${room.phase}`);
    }
    const players = room.players || [];
    if (players.length < 3) {
      return errorResponse(409, "MIN_PLAYERS", "Imposter requires at least 3 players");
    }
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
        imposterState: {
          category,
          secretWord,
          imposterId: imposter.playerId,
          clues: [],
          votes: {},
          accusedPlayerId: null,
          imposterCaught: false,
        },
      },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitClue") {
    if ((room.gameType || "GUESS_WHO") !== "IMPOSTER" || room.phase !== "CLUE") {
      return errorResponse(409, "INVALID_PHASE", "Clues are only allowed in Imposter CLUE phase");
    }
    const text = String(data?.text || "").trim();
    if (!text) {
      return errorResponse(400, "INVALID_INPUT", "text is required");
    }
    const imp = room.imposterState;
    if (!imp) {
      return errorResponse(409, "INVALID_STATE", "Imposter round not initialized");
    }
    const clues = [...(imp.clues || [])];
    if (clues.some((c) => c.playerId === caller.playerId)) {
      return errorResponse(409, "DUPLICATE_SUBMISSION", "You already submitted a clue");
    }
    clues.push({ playerId: caller.playerId, name: caller.name, text });
    const updated = await saveRoomWithRevision(
      { ...room, imposterState: { ...imp, clues } },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "startImposterVote") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can start voting");
    }
    if ((room.gameType || "GUESS_WHO") !== "IMPOSTER" || room.phase !== "CLUE") {
      return errorResponse(409, "INVALID_PHASE", `Cannot startImposterVote from ${room.phase}`);
    }
    if ((room.imposterState?.clues || []).length === 0) {
      return errorResponse(409, "NO_CLUES", "Cannot start voting with 0 clues");
    }
    const updated = await saveRoomWithRevision(
      { ...room, phase: "VOTE", voteEndsAt: Date.now() + VOTING_DURATION_MS },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "submitImposterVote") {
    if ((room.gameType || "GUESS_WHO") !== "IMPOSTER" || room.phase !== "VOTE") {
      return errorResponse(409, "INVALID_PHASE", "Voting is only allowed in VOTE phase");
    }
    const targetPlayerId = String(data?.targetPlayerId || "").trim();
    if (targetPlayerId === caller.playerId) {
      return errorResponse(400, "SELF_VOTE_FORBIDDEN", "Cannot vote for yourself");
    }
    if (!(room.players || []).some((p) => p.playerId === targetPlayerId)) {
      return errorResponse(400, "INVALID_PLAYER", "targetPlayerId must be in the room");
    }
    const imp = room.imposterState;
    const votes = { ...(imp?.votes || {}), [caller.playerId]: targetPlayerId };
    const updated = await saveRoomWithRevision(
      { ...room, imposterState: { ...imp, votes } },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "revealImposter") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can reveal Imposter results");
    }
    if (room.phase === "REVEAL" && room.imposterScoredAt) {
      return jsonResponse(200, { room: sanitizeRoomForCaller(room, caller) });
    }
    if ((room.gameType || "GUESS_WHO") !== "IMPOSTER" || room.phase !== "VOTE") {
      return errorResponse(409, "INVALID_PHASE", `Cannot revealImposter from ${room.phase}`);
    }
    const imp = room.imposterState;
    const votes = imp?.votes || {};
    const tally = new Map();
    for (const targetId of Object.values(votes)) {
      tally.set(targetId, (tally.get(targetId) || 0) + 1);
    }

    let topCount = 0;
    let accusedPlayerId = null;
    let tie = false;
    for (const [targetId, count] of tally.entries()) {
      if (count > topCount) {
        topCount = count;
        accusedPlayerId = targetId;
        tie = false;
      } else if (count === topCount) {
        tie = true;
      }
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

    const updatedPlayers = (room.players || []).map((p) => ({
      ...p,
      score: scores.get(p.playerId) ?? 0,
    }));

    const updated = await saveRoomWithRevision(
      {
        ...room,
        players: updatedPlayers,
        phase: "REVEAL",
        imposterScoredAt: Date.now(),
        imposterState: {
          ...imp,
          accusedPlayerId,
          imposterCaught,
        },
      },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  if (action === "resetRoom" || action === "playAgain") {
    if (!isHost) {
      return errorResponse(403, "FORBIDDEN", "Only the host can reset the room");
    }
    const nextGameType = data?.gameType
      ? String(data.gameType).trim().toUpperCase()
      : room.gameType || "GUESS_WHO";

    const resetPlayers = (room.players || []).map((p) => ({
      ...p,
      score: 0,
    }));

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
        players: resetPlayers,
        confessions: [],
        guesses: {},
        spotlightPlayerId: null,
        questions: [],
        answers: {},
        imposterState: null,
      },
      expectedRev
    );
    if (!updated) {
      return errorResponse(409, "CONFLICT_RETRY", "Concurrent update; please retry", {
        retryable: true,
      });
    }
    return jsonResponse(200, { room: sanitizeRoomForCaller(updated, caller) });
  }

  return errorResponse(400, "UNKNOWN_ACTION", `Unknown action: ${action}`);
};
