import test from "node:test";
import assert from "node:assert/strict";
import {
  appendOrMergeTranscriptChunk,
  buildVoiceSessionRecord,
  composeDeterministicOracleReply,
  filterVoiceSessions,
  formatVoiceSessionMarkdown,
  parseVoiceSessionMarkdown,
  removeVoiceSessionById,
  upsertVoiceSessionList,
  type VoiceTranscriptTurn,
} from "./voiceTranscriptHistory";

test("appendOrMergeTranscriptChunk merges streaming chunks per role and splits on speaker change", () => {
  let turns: VoiceTranscriptTurn[] = [];
  turns = appendOrMergeTranscriptChunk(turns, "oracle", "Bienvenida ", {
    nowIso: "2026-10-28T16:00:00.000Z",
    idPrefix: "o-1",
  });
  turns = appendOrMergeTranscriptChunk(turns, "oracle", "al santuario.", {
    nowIso: "2026-10-28T16:00:01.000Z",
  });
  turns = appendOrMergeTranscriptChunk(turns, "user", "¿Qué me dice Dos de Aguas?", {
    forceNewTurn: true,
    nowIso: "2026-10-28T16:00:05.000Z",
    idPrefix: "u-1",
  });

  assert.equal(turns.length, 2);
  assert.equal(turns[0].text, "Bienvenida al santuario.");
  assert.equal(turns[1].role, "user");
  assert.equal(turns[1].text, "¿Qué me dice Dos de Aguas?");
});

test("buildVoiceSessionRecord ignores empty transcripts and preserves Drive metadata on updates", () => {
  const empty = buildVoiceSessionRecord({
    sessionId: "VOZ-EMPTY",
    voice: "Kore",
    moonPhaseName: "Gibosa menguante",
    turns: [{ id: "1", role: "user", text: "   ", timestamp: "2026-10-28T16:00:00Z" }],
  });
  assert.equal(empty, null);

  const created = buildVoiceSessionRecord({
    sessionId: "VOZ-101",
    title: "Consulta de voz con el Oráculo",
    question: "Mi vínculo creativo",
    voice: "Zephyr",
    moonPhaseName: "Gibosa menguante",
    cards: [{ cardId: "copas-II", name: "Dos de Aguas", numeral: "II", reversed: false }],
    turns: [
      { id: "t1", role: "user", text: "Háblame de Dos de Aguas", timestamp: "2026-10-28T16:10:00Z" },
      { id: "t2", role: "oracle", text: "Habla de reciprocidad viva.", timestamp: "2026-10-28T16:10:04Z" },
    ],
    nowIso: "2026-10-28T16:10:04.000Z",
  });

  assert.ok(created);
  assert.equal(created.title, "Diálogo · Dos de Aguas");
  assert.equal(created.turns.length, 2);

  const withDrive = {
    ...created,
    driveFileId: "drive-abc-123",
    driveWebViewLink: "https://docs.google.com/document/d/drive-abc-123/edit",
  };

  const updated = buildVoiceSessionRecord({
    sessionId: "VOZ-101",
    voice: "Zephyr",
    moonPhaseName: "Gibosa menguante",
    turns: [
      ...withDrive.turns,
      { id: "t3", role: "user", text: "¿Y cómo aplicarlo hoy?", timestamp: "2026-10-28T16:12:00Z" },
    ],
    existingSession: withDrive,
    nowIso: "2026-10-28T16:12:00.000Z",
  });

  assert.ok(updated);
  assert.equal(updated.createdAt, "2026-10-28T16:10:04.000Z");
  assert.equal(updated.updatedAt, "2026-10-28T16:12:00.000Z");
  assert.equal(updated.driveFileId, "drive-abc-123");
  assert.equal(updated.turns.length, 3);
});

test("upsertVoiceSessionList, filterVoiceSessions, and removeVoiceSessionById manage workspace history cleanly", () => {
  const s1 = buildVoiceSessionRecord({
    sessionId: "VOZ-1",
    question: "Camino laboral con Diez de Raíces",
    voice: "Kore",
    moonPhaseName: "Luna llena",
    cards: [{ cardId: "oros-X", name: "Diez de Raíces", numeral: "X", reversed: false }],
    turns: [{ id: "1", role: "oracle", text: "Tus raíces sostienen el proyecto.", timestamp: "2026-10-28T14:00:00Z" }],
    nowIso: "2026-10-28T14:00:00.000Z",
  })!;

  const s2 = buildVoiceSessionRecord({
    sessionId: "VOZ-2",
    question: "Intuición nocturna",
    voice: "Charon",
    moonPhaseName: "Luna nueva",
    cards: [{ cardId: "major-XVII", name: "La Estrella", numeral: "XVII", reversed: true }],
    turns: [{ id: "2", role: "oracle", text: "Renueva la calma interior.", timestamp: "2026-10-28T15:00:00Z" }],
    nowIso: "2026-10-28T15:00:00.000Z",
  })!;

  let list = upsertVoiceSessionList([], s1);
  list = upsertVoiceSessionList(list, s2);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, "VOZ-2"); // newest first

  // Accent-insensitive filtering by card and dialogue text
  const byRaices = filterVoiceSessions(list, "raices");
  assert.equal(byRaices.length, 1);
  assert.equal(byRaices[0].id, "VOZ-1");

  const byDialogue = filterVoiceSessions(list, "calma interior");
  assert.equal(byDialogue.length, 1);
  assert.equal(byDialogue[0].id, "VOZ-2");

  const afterDelete = removeVoiceSessionById(list, "VOZ-2");
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, "VOZ-1");
});

test("formatVoiceSessionMarkdown and parseVoiceSessionMarkdown round-trip Drive workspace logs", () => {
  const original = buildVoiceSessionRecord({
    sessionId: "VOZ-777",
    title: "Lectura de Aguas y Raíces",
    question: "¿Qué etapa comienza?",
    voice: "Kore",
    moonPhaseName: "Gibosa menguante",
    cards: [
      { cardId: "copas-A", name: "As de Aguas", numeral: "A", reversed: false },
      { cardId: "oros-X", name: "Diez de Raíces", numeral: "X", reversed: true },
    ],
    turns: [
      { id: "a", role: "user", text: "¿Qué etapa comienza ahora?", timestamp: "2026-10-28T16:20:00Z" },
      { id: "b", role: "oracle", text: "Comienza una etapa de apertura emocional.", timestamp: "2026-10-28T16:20:05Z" },
    ],
    nowIso: "2026-10-28T16:20:05.000Z",
  })!;

  const md = formatVoiceSessionMarkdown(original);
  const parsed = parseVoiceSessionMarkdown(md, {
    driveFileId: "file-xyz",
    fileName: "Transcripción Oráculo · Lectura de Aguas y Raíces",
    webViewLink: "https://drive.google.com/file/d/file-xyz/view",
  });

  assert.ok(parsed);
  assert.equal(parsed.id, "VOZ-777");
  assert.equal(parsed.title, "Lectura de Aguas y Raíces");
  assert.equal(parsed.voice, "Kore");
  assert.equal(parsed.turns.length, 2);
  assert.equal(parsed.turns[0].role, "user");
  assert.equal(parsed.turns[1].role, "oracle");
  assert.equal(parsed.driveFileId, "file-xyz");
});

test("composeDeterministicOracleReply weaves active card names and user prompt", () => {
  const reply = composeDeterministicOracleReply({
    userMessage: "Quiero entender mi siguiente paso",
    cards: [{ cardId: "copas-II", name: "Dos de Aguas", numeral: "II", reversed: false }],
    priorTurnCount: 0,
  });
  assert.ok(reply.includes("Dos de Aguas"));
  assert.ok(reply.includes("Quiero entender mi siguiente paso"));
});
