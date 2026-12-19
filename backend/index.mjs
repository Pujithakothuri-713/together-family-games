import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME || "TogetherRooms";

const jsonResponse = (statusCode, payload) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

const generateCode = (length = 4) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

export const handler = async (event) => {
  const method = event?.requestContext?.http?.method || "POST";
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
    return jsonResponse(400, { error: "Invalid JSON body" });
  }

  const action = data?.action;
  const roomCode = String(data?.roomCode || "").trim().toUpperCase();

  if (action === "createRoom") {
    const hostName = String(data?.hostName || "Host").trim();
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
    const room = {
      roomCode: code,
      hostName,
      phase: "LOBBY",
      players: [{ name: hostName, score: 0 }],
      confessions: [],
      guesses: {},
    };
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { roomCode: code, room });
  }

  if (!roomCode) {
    return jsonResponse(400, { error: "roomCode is required" });
  }

  const existingRes = await docClient.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { roomCode } })
  );
  const room = existingRes.Item;
  if (!room) {
    return jsonResponse(404, { error: "Room not found" });
  }

  if (action === "getRoom") {
    return jsonResponse(200, { room });
  }

  if (action === "joinRoom") {
    const playerName = String(data?.playerName || "").trim();
    if (!playerName) {
      return jsonResponse(400, { error: "playerName is required" });
    }
    const players = room.players || [];
    if (!players.some((p) => p.name.toLowerCase() === playerName.toLowerCase())) {
      players.push({ name: playerName, score: 0 });
      room.players = players;
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    }
    return jsonResponse(200, { room });
  }

  if (action === "startGame") {
    room.phase = "SUBMIT";
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { room });
  }

  if (action === "submitConfession") {
    const playerName = String(data?.playerName || "").trim();
    const text = String(data?.text || "").trim();
    if (!playerName || !text) {
      return jsonResponse(400, { error: "playerName and text are required" });
    }
    const confessions = room.confessions || [];
    confessions.push({ id: `c${confessions.length + 1}`, author: playerName, text });
    room.confessions = confessions;
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { room });
  }

  if (action === "startVoting") {
    room.phase = "VOTE";
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { room });
  }

  if (action === "submitGuesses") {
    const playerName = String(data?.playerName || "").trim();
    const guesses = data?.guesses || {};
    room.guesses = { ...(room.guesses || {}), [playerName]: guesses };
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { room });
  }

  if (action === "revealAndScore") {
    const confMap = Object.fromEntries(
      (room.confessions || []).map((c) => [c.id, c.author])
    );
    const scores = Object.fromEntries((room.players || []).map((p) => [p.name, 0]));
    for (const [voter, playerGuesses] of Object.entries(room.guesses || {})) {
      for (const [confId, guessedAuthor] of Object.entries(playerGuesses || {})) {
        if (confMap[confId] === guessedAuthor && voter in scores) {
          scores[voter] += 10;
        }
      }
    }
    room.players = (room.players || []).map((p) => ({
      ...p,
      score: scores[p.name] ?? 0,
    }));
    room.phase = "REVEAL";
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: room }));
    return jsonResponse(200, { room });
  }

  return jsonResponse(400, { error: `Unknown action: ${action}` });
};
