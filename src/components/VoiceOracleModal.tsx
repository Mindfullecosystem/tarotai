import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { useAccess } from "../context/AccessContext";
import {
  DIGITAL_PASS_PLAN,
  LIVE_SESSION_PLAN,
  formatEuroPrice,
} from "../lib/accessQuota";
import {
  appendOrMergeTranscriptChunk,
  buildVoiceSessionRecord,
  composeDeterministicOracleReply,
  type VoiceTranscriptCardSnapshot,
  type VoiceTranscriptSession,
  type VoiceTranscriptTurn,
} from "../lib/voiceTranscriptHistory";
import {
  buildOracleCycleMemory,
  type OracleCycleMemory,
} from "../lib/cycleEvolution";
import { acquireScrollLock } from "../lib/scrollLock";
import { Square, Volume2 } from "lucide-react";
import { buildCustomNoteReading } from "../services/readingSheetExportService";
import { formatMicrophoneError } from "../lib/creatorMode";
import { moonPhase } from "./MoonPhase";
import CardFace from "./CardFace";
import VoiceTranscriptHistoryPanel from "./VoiceTranscriptHistoryPanel";

const VOICES = [
  { id: "Kore", label: "Kore · Serena" },
  { id: "Zephyr", label: "Zephyr · Etérea" },
  { id: "Charon", label: "Charon · Profunda" },
  { id: "Fenrir", label: "Fenrir · Ancestral" },
] as const;

function createSessionId(): string {
  return `VOZ-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768;
  }
  return float32;
}

export default function VoiceOracleModal() {
  const {
    isVoiceOracleOpen,
    voiceOraclePayload,
    closeVoiceOracle,
    resolveCard,
    resolvedDeck,
  } = useCustomDeck();
  const {
    isConnected,
    isLoggingIn,
    handleLogin,
    sessionReadings,
    voiceTranscripts,
    syncingVoiceTranscripts,
    upsertVoiceTranscript,
    deleteVoiceTranscript,
    requestSaveVoiceTranscriptToDrive,
    syncVoiceTranscriptsFromDrive,
    requestExportReadingToSheet,
  } = useWorkspace();

  const {
    voiceAccess,
    recordVoiceSeconds,
    recordOracleWrittenTurn,
    openCheckout,
  } = useAccess();

  const [activeTab, setActiveTab] = useState<"session" | "history">("session");
  const [currentSessionId, setCurrentSessionId] = useState<string>(() =>
    createSessionId()
  );
  const [resumedSession, setResumedSession] =
    useState<VoiceTranscriptSession | null>(null);

  const [status, setStatus] = useState<
    "idle" | "connecting" | "live" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [trialNotice, setTrialNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [sendingTurn, setSendingTurn] = useState(false);
  const [voice, setVoice] = useState<string>("Kore");
  const [micMuted, setMicMuted] = useState(false);
  const [textDraft, setTextDraft] = useState("");
  const [transcript, setTranscript] = useState<VoiceTranscriptTurn[]>([]);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micMutedRef = useRef(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micEnergyRef = useRef<number>(0);
  const oracleEnergyRef = useRef<number>(0);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const transcriptBoxRef = useRef<HTMLDivElement | null>(null);
  const voiceTranscriptsRef = useRef<VoiceTranscriptSession[]>(voiceTranscripts);
  const lastSavedSignatureRef = useRef<string>("");
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    voiceTranscriptsRef.current = voiceTranscripts;
  }, [voiceTranscripts]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  const currentMoonName = useMemo(() => moonPhase().name, []);

  // Cartas activas en la sesión (de la tirada actual o de una lectura retomada del historial)
  const activeCardsSnapshot = useMemo<VoiceTranscriptCardSnapshot[]>(() => {
    if (resumedSession) {
      return resumedSession.cards;
    }
    if (
      voiceOraclePayload?.drawnCards &&
      voiceOraclePayload.drawnCards.length > 0
    ) {
      const positions = ["Pasado", "Presente", "Futuro"];
      return voiceOraclePayload.drawnCards.map((d, idx) => {
        const rc = resolveCard(d.card);
        return {
          cardId: rc.id,
          name: rc.name,
          numeral: rc.numeral,
          reversed: Boolean(d.reversed),
          position: positions[idx] ?? `Carta ${idx + 1}`,
        };
      });
    }
    if (voiceOraclePayload?.singleCard) {
      const rc = resolveCard(voiceOraclePayload.singleCard);
      return [
        {
          cardId: rc.id,
          name: rc.name,
          numeral: rc.numeral,
          reversed: false,
        },
      ];
    }
    return [];
  }, [resolveCard, resumedSession, voiceOraclePayload]);

  const activeSessionQuestion =
    resumedSession?.question || voiceOraclePayload?.question || "";
  const activeSessionTitle =
    resumedSession?.title ||
    voiceOraclePayload?.title ||
    "Cámara de Voz del Oráculo";

  const cycleMemory = useMemo<OracleCycleMemory>(() => {
    let savedBirthDate: string | null = null;
    if (typeof window !== "undefined") {
      try {
        savedBirthDate = window.localStorage.getItem("arcana_birth_date_v1");
      } catch {
        savedBirthDate = null;
      }
    }
    return buildOracleCycleMemory({
      readings: sessionReadings,
      transcripts: voiceTranscripts,
      birthDateIso: savedBirthDate,
      moonPhaseName: resumedSession?.moonPhaseName || currentMoonName,
      resolveCard,
    });
  }, [
    currentMoonName,
    resolveCard,
    resumedSession?.moonPhaseName,
    sessionReadings,
    voiceTranscripts,
  ]);

  const contextSummary = useMemo(() => {
    const moon = resumedSession?.moonPhaseName || currentMoonName;
    const lines = [`Fase lunar actual: ${moon}.`];
    if (activeSessionQuestion) {
      lines.push(`Pregunta o intención: "${activeSessionQuestion}".`);
    }
    if (activeCardsSnapshot.length > 0) {
      const desc = activeCardsSnapshot
        .map((c) => {
          const deckCard = resolvedDeck.find((dc) => dc.id === c.cardId);
          const meaning = deckCard ? ` — ${deckCard.description}` : "";
          const prefix = c.position ? `${c.position}: ` : "";
          return `${prefix}${c.name} (${
            c.reversed ? "Invertida" : "Al derecho"
          })${meaning}`;
        })
        .join("\n");
      lines.push(`Cartas sobre la mesa:\n${desc}`);
    }
    if (!resumedSession && voiceOraclePayload?.extraNotes) {
      lines.push(voiceOraclePayload.extraNotes);
    }
    if (cycleMemory.hasMemory && cycleMemory.promptText) {
      lines.push(cycleMemory.promptText);
    }
    return lines.join("\n");
  }, [
    activeCardsSnapshot,
    activeSessionQuestion,
    currentMoonName,
    cycleMemory,
    resolvedDeck,
    resumedSession,
    voiceOraclePayload?.extraNotes,
  ]);

  const buildCurrentSessionRecord = useCallback((): VoiceTranscriptSession | null => {
    const existing =
      voiceTranscriptsRef.current.find((s) => s.id === currentSessionId) ??
      resumedSession;
    return buildVoiceSessionRecord({
      sessionId: currentSessionId,
      title: activeSessionTitle,
      question: activeSessionQuestion,
      voice,
      moonPhaseName: resumedSession?.moonPhaseName || currentMoonName,
      cards: activeCardsSnapshot,
      turns: transcript,
      existingSession: existing,
    });
  }, [
    activeCardsSnapshot,
    activeSessionQuestion,
    activeSessionTitle,
    currentMoonName,
    currentSessionId,
    resumedSession,
    transcript,
    voice,
  ]);

  // Guardado automático en el espacio de trabajo cada vez que avanza la transcripción
  useEffect(() => {
    if (!isVoiceOracleOpen || transcript.length === 0) return;
    const record = buildCurrentSessionRecord();
    if (!record) return;

    const signature = JSON.stringify({
      id: record.id,
      voice: record.voice,
      title: record.title,
      turns: record.turns.map((t) => `${t.role}:${t.text}`),
    });
    if (signature === lastSavedSignatureRef.current) return;

    const timer = window.setTimeout(() => {
      lastSavedSignatureRef.current = signature;
      upsertVoiceTranscript(record);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [
    buildCurrentSessionRecord,
    isVoiceOracleOpen,
    transcript,
    upsertVoiceTranscript,
  ]);

  const flushSaveCurrentSession = useCallback(() => {
    const record = buildCurrentSessionRecord();
    if (!record) return null;
    const signature = JSON.stringify({
      id: record.id,
      voice: record.voice,
      title: record.title,
      turns: record.turns.map((t) => `${t.role}:${t.text}`),
    });
    if (signature !== lastSavedSignatureRef.current) {
      lastSavedSignatureRef.current = signature;
      upsertVoiceTranscript(record);
    }
    return record;
  }, [buildCurrentSessionRecord, upsertVoiceTranscript]);

  const stopScheduledAudio = useCallback(() => {
    for (const node of activeSourcesRef.current) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    oracleEnergyRef.current = 0;
  }, []);

  const stopSpeechPlayback = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech cancel errors
      }
    }
    setSpeakingTurnId(null);
  }, []);

  const handleToggleSpeakTurn = useCallback(
    (turn: VoiceTranscriptTurn) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      if (speakingTurnId === turn.id) {
        stopSpeechPlayback();
        return;
      }
      stopSpeechPlayback();
      const utterance = new SpeechSynthesisUtterance(turn.text);
      utterance.lang = "es-ES";
      utterance.rate = 0.96;
      utterance.pitch = voice === "Charon" || voice === "Fenrir" ? 0.9 : 1.02;
      const voices = window.speechSynthesis.getVoices();
      const esVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith("es-es")) ??
        voices.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (esVoice) utterance.voice = esVoice;
      utterance.onend = () => setSpeakingTurnId(null);
      utterance.onerror = () => setSpeakingTurnId(null);
      setSpeakingTurnId(turn.id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingTurnId, stopSpeechPlayback, voice]
  );

  const teardownSession = useCallback(() => {
    stopSpeechPlayback();
    stopScheduledAudio();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    micEnergyRef.current = 0;
    oracleEnergyRef.current = 0;
    setStatus("idle");
  }, [stopScheduledAudio]);

  // Inicializar sesión limpia o retomada al abrir el modal desde fuera
  useEffect(() => {
    if (isVoiceOracleOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setActiveTab("session");
      const targetResume = voiceOraclePayload?.resumeSession ?? null;
      if (targetResume) {
        setCurrentSessionId(targetResume.id);
        setResumedSession(targetResume);
        setVoice(targetResume.voice || "Kore");
        setTranscript(targetResume.turns);
        lastSavedSignatureRef.current = JSON.stringify({
          id: targetResume.id,
          voice: targetResume.voice,
          title: targetResume.title,
          turns: targetResume.turns.map((t) => `${t.role}:${t.text}`),
        });
      } else {
        setCurrentSessionId(createSessionId());
        setResumedSession(null);
        setTranscript([]);
        lastSavedSignatureRef.current = "";
      }
      setTextDraft("");
      setErrorMsg("");
      setTrialNotice("");
      setFormError("");
    } else if (!isVoiceOracleOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [isVoiceOracleOpen, voiceOraclePayload]);

  // Contador en tiempo real para la prueba de cortesía de 2 minutos de voz en vivo
  useEffect(() => {
    if (!isVoiceOracleOpen || status !== "live" || voiceAccess.hasPass) {
      return;
    }
    const interval = window.setInterval(() => {
      recordVoiceSeconds(1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isVoiceOracleOpen, recordVoiceSeconds, status, voiceAccess.hasPass]);

  // Cierre elegante al agotarse los 2 minutos de cortesía en vivo
  useEffect(() => {
    if (
      status === "live" &&
      !voiceAccess.hasPass &&
      voiceAccess.remainingVoiceSeconds <= 0
    ) {
      flushSaveCurrentSession();
      teardownSession();
      setTrialNotice(
        "Has completado tus 2 minutos gratuitos de voz en vivo. Tu diálogo se ha guardado en Historial."
      );
    }
  }, [
    flushSaveCurrentSession,
    status,
    teardownSession,
    voiceAccess.hasPass,
    voiceAccess.remainingVoiceSeconds,
  ]);

  const appendTranscriptChunk = useCallback(
    (
      role: "user" | "oracle",
      chunkText: string,
      opts?: { forceNewTurn?: boolean }
    ) => {
      if (!chunkText) return;
      setTranscript((prev) =>
        appendOrMergeTranscriptChunk(prev, role, chunkText, opts)
      );
    },
    []
  );

  const playOracleChunk = useCallback((base64Audio: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === "suspended") {
      outCtx.resume().catch(() => {});
    }

    const samples = base64Pcm16ToFloat32(base64Audio);
    if (samples.length === 0) return;

    let sum = 0;
    for (let i = 0; i < samples.length; i += 8) {
      sum += samples[i] * samples[i];
    }
    oracleEnergyRef.current = Math.min(
      1,
      Math.sqrt(sum / Math.max(1, samples.length / 8)) * 4.2
    );

    const buffer = outCtx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.02;
    }

    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += buffer.duration;
    activeSourcesRef.current.add(source);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        oracleEnergyRef.current = 0;
      }
    };
  }, []);

  const startLiveOracle = async () => {
    if (!voiceAccess.canStartLiveVoice) {
      setTrialNotice(
        "Ya disfrutaste de la prueba gratuita de 2 minutos de voz en vivo. Activa el Pase Círculo Lunar para conversar sin límite."
      );
      return;
    }
    teardownSession();
    setErrorMsg("");
    setTrialNotice("");
    setFormError("");
    setStatus("connecting");

    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        throw new Error("mediaDevices not supported");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const priorSummary =
        transcript.length > 0
          ? `\nDiálogo previo retomado:\n${transcript
              .slice(-6)
              .map((t) => `${t.role === "oracle" ? "Oráculo" : "Consultante"}: ${t.text}`)
              .join("\n")}`
          : "";
      const params = new URLSearchParams({
        voice,
        context: `${contextSummary}${priorSummary}`,
      });
      const ws = new WebSocket(
        `${proto}//${window.location.host}/api/oracle-live?${params.toString()}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            audio?: string;
            text?: string;
            interrupted?: boolean;
            message?: string;
          };

          if (msg.type === "ready") {
            setStatus("live");
            if (activeCardsSnapshot.length > 0 && transcript.length === 0) {
              ws.send(
                JSON.stringify({
                  type: "text",
                  text: "Salúdame brevemente como el Oráculo de Arcana y dame tu primera impresión hablada sobre las cartas que tengo ahora mismo frente a mí.",
                })
              );
            }
          } else if (msg.type === "audio" && msg.audio) {
            playOracleChunk(msg.audio);
          } else if (msg.type === "outputTranscription" && msg.text) {
            appendTranscriptChunk("oracle", msg.text);
          } else if (msg.type === "inputTranscription" && msg.text) {
            appendTranscriptChunk("user", msg.text);
          } else if (msg.type === "interrupted" || msg.interrupted) {
            stopScheduledAudio();
          } else if (msg.type === "error") {
            setErrorMsg(
              msg.message || "Error en la conexión de voz con el Oráculo."
            );
            setStatus("error");
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onerror = () => {
        setErrorMsg("No se pudo establecer el canal de voz en tiempo real.");
        setStatus("error");
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === "error" ? "error" : "idle"));
      };

      const sourceNode = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      sourceNode.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      processor.onaudioprocess = (e) => {
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        if (micMutedRef.current) {
          micEnergyRef.current = 0;
          return;
        }
        const channel = e.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < channel.length; i += 8) {
          sum += channel[i] * channel[i];
        }
        micEnergyRef.current = Math.min(
          1,
          Math.sqrt(sum / Math.max(1, channel.length / 8)) * 5
        );

        const base64 = float32ToPcm16Base64(channel);
        socket.send(JSON.stringify({ audio: base64 }));
      };
    } catch (err) {
      teardownSession();
      setStatus("error");
      setErrorMsg(formatMicrophoneError(err));
    }
  };

  const handleSendTextPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textDraft.trim();
    if (!trimmed) {
      setFormError("Escribe una pregunta o reflexión para consultar al Oráculo.");
      return;
    }

    const isLiveSocket =
      status === "live" &&
      wsRef.current &&
      wsRef.current.readyState === WebSocket.OPEN;

    if (!isLiveSocket && !voiceAccess.canSendWrittenTurn) {
      setFormError(
        "Has completado tus consultas escritas de cortesía. Activa el Pase Círculo Lunar para continuar sin límite."
      );
      return;
    }

    setFormError("");
    setTextDraft("");

    const priorSnapshot = transcript;
    appendTranscriptChunk("user", trimmed, { forceNewTurn: true });

    if (isLiveSocket && wsRef.current) {
      wsRef.current.send(JSON.stringify({ type: "text", text: trimmed }));
      return;
    }

    recordOracleWrittenTurn();
    setSendingTurn(true);
    try {
      const response = await fetch("/api/oracle-turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userMessage: trimmed,
          contextSummary,
          cards: activeCardsSnapshot,
          priorTurns: priorSnapshot.map((t) => ({
            role: t.role,
            text: t.text,
          })),
        }),
      });

      const payload = (await response.json()) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !payload.reply) {
        const fallback = composeDeterministicOracleReply({
          userMessage: trimmed,
          contextSummary,
          cards: activeCardsSnapshot,
          priorTurnCount: priorSnapshot.length,
        });
        appendTranscriptChunk("oracle", fallback, { forceNewTurn: true });
        return;
      }

      appendTranscriptChunk("oracle", payload.reply, { forceNewTurn: true });
    } catch {
      const fallback = composeDeterministicOracleReply({
        userMessage: trimmed,
        contextSummary,
        cards: activeCardsSnapshot,
        priorTurnCount: priorSnapshot.length,
      });
      appendTranscriptChunk("oracle", fallback, { forceNewTurn: true });
    } finally {
      setSendingTurn(false);
    }
  };

  const handleStartFreshConsultation = () => {
    flushSaveCurrentSession();
    teardownSession();
    setCurrentSessionId(createSessionId());
    setResumedSession(null);
    setTranscript([]);
    setTextDraft("");
    setErrorMsg("");
    setFormError("");
    lastSavedSignatureRef.current = "";
    setActiveTab("session");
  };

  const handleResumeSession = (session: VoiceTranscriptSession) => {
    flushSaveCurrentSession();
    teardownSession();
    setCurrentSessionId(session.id);
    setResumedSession(session);
    setVoice(session.voice || "Kore");
    setTranscript(session.turns);
    setTextDraft("");
    setErrorMsg("");
    setFormError("");
    lastSavedSignatureRef.current = JSON.stringify({
      id: session.id,
      voice: session.voice,
      title: session.title,
      turns: session.turns.map((t) => `${t.role}:${t.text}`),
    });
    setActiveTab("session");
  };

  const exportSessionToSheets = (session: VoiceTranscriptSession) => {
    if (session.turns.length === 0) return;
    const cardsLabel =
      session.cards.length > 0
        ? session.cards.map((c) => c.name).join(" · ")
        : "Consulta guiada con el Oráculo";
    const fullDialog = session.turns
      .map(
        (t) =>
          `${t.role === "oracle" ? "Oráculo" : "Consultante"}: ${t.text.trim()}`
      )
      .join(" | ");
    const entry = buildCustomNoteReading({
      question: session.question || session.title,
      cardsText: cardsLabel,
      notes: fullDialog,
    });
    upsertVoiceTranscript({
      ...session,
      exportedToSheets: true,
    });
    void requestExportReadingToSheet(entry);
  };

  useEffect(() => {
    if (activeTab === "session" && transcriptBoxRef.current) {
      transcriptBoxRef.current.scrollTop = transcriptBoxRef.current.scrollHeight;
    }
  }, [activeTab, transcript]);

  useEffect(() => {
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Esfera armónica en canvas (estática en reposo; animada únicamente mientras el canal de voz está activo)
  useEffect(() => {
    if (!isVoiceOracleOpen || activeTab !== "session") return;
    let raf = 0;
    let phase = 0.6;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shouldAnimate =
      !prefersReducedMotion && (status === "live" || status === "connecting");

    const drawFrame = () => {
      const canvas = waveCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const energy = shouldAnimate
        ? Math.max(micEnergyRef.current, oracleEnergyRef.current)
        : 0.08;
      phase += 0.035 + energy * 0.09;

      for (let ring = 0; ring < 3; ring++) {
        const baseR = 34 + ring * 15 + energy * 16;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.08) {
          const wave =
            Math.sin(a * (4 + ring * 2) + phase * (ring % 2 ? -1 : 1)) *
            (2.2 + energy * 11);
          const r = baseR + wave;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle =
          oracleEnergyRef.current > micEnergyRef.current
            ? `rgba(240, 212, 154, ${0.78 - ring * 0.22})`
            : `rgba(143, 181, 164, ${0.72 - ring * 0.2})`;
        ctx.lineWidth = ring === 0 ? 2 : 1.2;
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.25);
      ctx.beginPath();
      const starR = 15 + energy * 9;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? starR : starR * 0.38;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(217, 179, 108, 0.88)";
      ctx.fill();
      ctx.restore();

      if (shouldAnimate) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [activeTab, isVoiceOracleOpen, status]);

  useEffect(() => {
    if (!isVoiceOracleOpen) {
      teardownSession();
      return;
    }
    const releaseScroll = acquireScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        flushSaveCurrentSession();
        teardownSession();
        closeVoiceOracle();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      releaseScroll();
    };
  }, [
    closeVoiceOracle,
    flushSaveCurrentSession,
    isVoiceOracleOpen,
    teardownSession,
  ]);

  if (!isVoiceOracleOpen) return null;

  const handleClose = () => {
    flushSaveCurrentSession();
    teardownSession();
    closeVoiceOracle();
  };

  const handleSwitchTab = (nextTab: "session" | "history") => {
    if (nextTab === "history") {
      flushSaveCurrentSession();
    }
    setActiveTab(nextTab);
  };

  const handleSaveActiveToDrive = () => {
    const saved = flushSaveCurrentSession();
    if (!saved) return;
    void requestSaveVoiceTranscriptToDrive(saved);
  };

  const handleExportActiveToSheets = () => {
    const saved = flushSaveCurrentSession();
    if (!saved) return;
    exportSessionToSheets(saved);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Conversación de voz con el Oráculo"
    >
      <button
        type="button"
        onClick={handleClose}
        className="backdrop-in absolute inset-0 bg-night-950/95"
        aria-label="Cerrar Oráculo de Voz"
      />

      <div className="modal-in relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-gold-500/50 bg-night-900 shadow-[0_30px_90px_rgba(0,0,0,0.85)] sm:rounded-2xl">
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-gold-700 via-gold-300 to-gold-700" />

        {/* Cabecera y conmutador de vistas */}
        <div className="shrink-0 border-b border-gold-700/30 px-5 pt-4 pb-3.5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-[11px] font-semibold tracking-[0.2em] text-gold-400">
                Voz Bidireccional en Vivo · Cámara del Oráculo
              </p>
              <h3 className="mt-0.5 line-clamp-2 font-display text-lg leading-snug font-bold text-ivory sm:text-2xl">
                {activeSessionTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-600/50 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
              aria-label="Cerrar ventana del Oráculo"
            >
              ✕
            </button>
          </div>

          <div
            className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl border border-gold-700/35 bg-night-950/80 p-1"
            role="tablist"
            aria-label="Secciones de la Cámara del Oráculo"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "session"}
              onClick={() => handleSwitchTab("session")}
              className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 py-2 font-display text-xs font-semibold tracking-wider transition-colors ${
                activeTab === "session"
                  ? "bg-gold-500 text-night-950"
                  : "text-plum-300 hover:text-gold-300"
              }`}
            >
              Sesión activa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "history"}
              onClick={() => handleSwitchTab("history")}
              className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 py-2 font-display text-xs font-semibold tracking-wider tabular-nums transition-colors ${
                activeTab === "history"
                  ? "bg-gold-500 text-night-950"
                  : "text-plum-300 hover:text-gold-300"
              }`}
            >
              Historial ({voiceTranscripts.length})
            </button>
          </div>
        </div>

        {/* Cuerpo desplazable */}
        <div
          ref={modalBodyRef}
          className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain p-4 sm:p-5"
        >
          {activeTab === "history" ? (
            <VoiceTranscriptHistoryPanel
              sessions={voiceTranscripts}
              activeSessionId={currentSessionId}
              resolvedDeck={resolvedDeck}
              isConnected={isConnected}
              isLoggingIn={isLoggingIn}
              syncingVoiceTranscripts={syncingVoiceTranscripts}
              onResumeSession={handleResumeSession}
              onSaveToDrive={(session) => {
                void requestSaveVoiceTranscriptToDrive(session);
              }}
              onExportToSheets={exportSessionToSheets}
              onDeleteSession={deleteVoiceTranscript}
              onSyncFromDrive={() => {
                void syncVoiceTranscriptsFromDrive();
              }}
              onConnectWorkspace={() => {
                void handleLogin();
              }}
              onStartNewReading={handleStartFreshConsultation}
            />
          ) : (
            <>
              {/* Aviso silencioso cuando se está retomando una lectura guardada */}
              {resumedSession && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-700/25 pb-3 text-sm text-parch">
                  <span>
                    Lectura retomada del historial ·{" "}
                    <span className="text-gold-300 tabular-nums">
                      {transcript.length}{" "}
                      {transcript.length === 1
                        ? "intervención"
                        : "intervenciones"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleStartFreshConsultation}
                    className="min-h-[44px] whitespace-nowrap rounded-xl border border-gold-700/50 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:border-gold-400"
                  >
                    Nueva consulta
                  </button>
                </div>
              )}

              {/* Sintonía con la memoria acumulada del Grimorio */}
              {cycleMemory.hasMemory && cycleMemory.badgeSummary && (
                <div className="rounded-xl border border-gold-600/35 bg-gold-500/10 px-3.5 py-2.5 text-xs italic text-gold-200">
                  <span className="font-display font-bold not-italic tracking-wider text-gold-300">
                    ✦ Sintonizado con tu Grimorio:{" "}
                  </span>
                  <span>{cycleMemory.badgeSummary}</span>
                </div>
              )}

              {/* Cartas presentes en la consulta actual */}
              {activeCardsSnapshot.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-gold-700/35 bg-night-950/65 p-3">
                  {activeCardsSnapshot.length === 1 ? (
                    (() => {
                      const snap = activeCardsSnapshot[0];
                      const fullCard = resolvedDeck.find(
                        (c) => c.id === snap.cardId
                      );
                      return (
                        <div className="flex items-center gap-3">
                          {fullCard && (
                            <div
                              className={`w-14 shrink-0 sm:w-16 ${
                                snap.reversed ? "rotate-180" : ""
                              }`}
                            >
                              <CardFace
                                card={fullCard}
                                className="w-full rounded-md"
                              />
                            </div>
                          )}
                          <div className="text-left">
                            <p className="font-display text-sm font-bold text-gold-300">
                              {snap.name}
                            </p>
                            {fullCard?.description && (
                              <p className="line-clamp-2 max-w-xs text-sm italic text-parch">
                                {fullCard.description}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    activeCardsSnapshot.map((snap, idx) => {
                      const fullCard = resolvedDeck.find(
                        (c) => c.id === snap.cardId
                      );
                      return (
                        <div
                          key={`${snap.cardId}-${idx}`}
                          className="flex flex-col items-center"
                        >
                          {fullCard && (
                            <div
                              className={`w-14 sm:w-16 ${
                                snap.reversed ? "rotate-180" : ""
                              }`}
                            >
                              <CardFace
                                card={fullCard}
                                className="w-full rounded-md"
                              />
                            </div>
                          )}
                          <span className="mt-1 max-w-[88px] truncate font-display text-[11px] tracking-wider text-gold-300">
                            {snap.name}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Esfera armónica + controles principales de voz */}
              <div className="flex flex-col items-center rounded-2xl border border-gold-700/35 bg-night-800/60 p-3.5 text-center">
                <canvas
                  ref={waveCanvasRef}
                  width={168}
                  height={168}
                  className="h-20 w-20 sm:h-24 sm:w-24"
                  aria-hidden="true"
                />

                <p className="mt-1 font-display text-xs uppercase tracking-[0.16em] text-gold-300">
                  {status === "idle" &&
                    (voiceAccess.canStartLiveVoice
                      ? "Activa tu micrófono o escribe tu consulta debajo"
                      : "Prueba de cortesía de voz completada")}
                  {status === "connecting" && "Sintonizando con el Oráculo…"}
                  {status === "live" &&
                    (micMuted
                      ? "Micrófono en pausa · El Oráculo aguarda"
                      : "Canal de voz abierto · Habla con naturalidad")}
                  {status === "error" &&
                    "Consulta escrita y lectura en voz alta activas"}
                </p>

                <p className="mt-1.5 text-sm italic text-parch tabular-nums">
                  {voiceAccess.statusText}
                </p>

                {trialNotice && (
                  <p
                    className="mt-2 max-w-md text-sm italic text-gold-300"
                    role="status"
                  >
                    {trialNotice}
                  </p>
                )}

                {errorMsg && (
                  <p
                    className="mt-2 max-w-md rounded-xl border border-gold-600/35 bg-night-950/75 px-3.5 py-2 text-sm italic text-parch"
                    role="status"
                  >
                    {errorMsg}
                  </p>
                )}

                {(status === "idle" || status === "error") &&
                voiceAccess.canStartLiveVoice ? (
                  <div
                    className="mt-3.5 flex flex-wrap justify-center gap-2"
                    role="group"
                    aria-label="Timbre vocal del Oráculo"
                  >
                    {VOICES.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVoice(v.id)}
                        aria-pressed={voice === v.id}
                        className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                          voice === v.id
                            ? "border-gold-400 bg-gold-500 text-night-950"
                            : "border-gold-700/45 text-plum-300 hover:text-gold-300"
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="mt-4 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
                  {status !== "live" && status !== "connecting" ? (
                    voiceAccess.canStartLiveVoice ? (
                      <button
                        type="button"
                        onClick={startLiveOracle}
                        className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-gold-500 px-6 py-2.5 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400 sm:w-auto sm:whitespace-nowrap"
                      >
                        Iniciar conversación por voz
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            flushSaveCurrentSession();
                            teardownSession();
                            closeVoiceOracle();
                            openCheckout(DIGITAL_PASS_PLAN);
                          }}
                          className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-gold-500 px-5 py-2.5 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.15em] text-night-950 transition-colors hover:bg-gold-400 sm:w-auto sm:whitespace-nowrap"
                        >
                          Activar Voz Ilimitada ({formatEuroPrice(DIGITAL_PASS_PLAN.price)})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            flushSaveCurrentSession();
                            teardownSession();
                            closeVoiceOracle();
                            openCheckout(LIVE_SESSION_PLAN);
                          }}
                          className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-gold-500/60 px-5 py-2.5 text-center font-display text-xs font-semibold uppercase leading-snug tracking-[0.15em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:w-auto sm:whitespace-nowrap"
                        >
                          Sesión con Elena ({formatEuroPrice(LIVE_SESSION_PLAN.price)})
                        </button>
                      </>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setMicMuted((m) => !m)}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center whitespace-nowrap rounded-xl border px-5 py-2.5 font-display text-xs font-bold uppercase tracking-wider transition-colors sm:w-auto ${
                          micMuted
                            ? "border-rose-400/60 bg-rose-400/15 text-rose-300"
                            : "border-gold-400 bg-gold-500/20 text-gold-200"
                        }`}
                      >
                        {micMuted ? "Reactivar micrófono" : "Silenciar micrófono"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          flushSaveCurrentSession();
                          teardownSession();
                        }}
                        className="inline-flex min-h-[46px] w-full items-center justify-center whitespace-nowrap rounded-xl border border-gold-700/60 px-5 py-2.5 font-display text-xs font-semibold uppercase tracking-wider text-plum-300 hover:border-rose-400 hover:text-rose-300 sm:w-auto"
                      >
                        Finalizar voz
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Registro en vivo de la conversación actual */}
              <div
                ref={transcriptBoxRef}
                className="max-h-56 divide-y divide-gold-700/20 overflow-y-auto rounded-xl border border-gold-700/30 bg-night-950/75 px-4 py-3"
                aria-live="polite"
              >
                {transcript.length === 0 ? (
                  <p className="py-2 text-center text-base italic text-plum-300">
                    Aquí aparecerá el diálogo con el Oráculo. Todo lo conversado se guarda automáticamente en tu espacio para que puedas revisarlo en la pestaña Historial.
                  </p>
                ) : (
                  transcript.map((item) => (
                    <div
                      key={item.id}
                      className={`py-2.5 text-base leading-relaxed first:pt-0.5 last:pb-0.5 ${
                        item.role === "oracle"
                          ? "italic text-gold-200"
                          : "text-ivory"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="mr-2 font-display text-[11px] font-bold not-italic tracking-wider text-gold-400">
                            {item.role === "oracle" ? "Oráculo:" : "Tú:"}
                          </span>
                          {item.text}
                        </div>
                        {item.role === "oracle" &&
                          typeof window !== "undefined" &&
                          "speechSynthesis" in window && (
                            <button
                              type="button"
                              onClick={() => handleToggleSpeakTurn(item)}
                              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-gold-600/40 bg-night-900/80 px-2.5 py-1 font-display text-[11px] font-semibold not-italic tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                              aria-label={
                                speakingTurnId === item.id
                                  ? "Detener lectura en voz alta"
                                  : "Escuchar respuesta del Oráculo"
                              }
                            >
                              {speakingTurnId === item.id ? (
                                <>
                                  <Square className="h-3 w-3" aria-hidden="true" />
                                  <span>Detener</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Escuchar</span>
                                </>
                              )}
                            </button>
                          )}
                      </div>
                    </div>
                  ))
                )}
                {sendingTurn && (
                  <p className="pt-2.5 text-sm italic text-gold-300">
                    El Oráculo está contemplando tus cartas…
                  </p>
                )}
              </div>

              {/* Estado de guardado en espacio de trabajo + acciones de exportación */}
              {transcript.length > 0 && (
                <div className="space-y-3 border-t border-gold-700/30 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-plum-300 tabular-nums">
                    <span>
                      Guardado en tu espacio · {transcript.length}{" "}
                      {transcript.length === 1
                        ? "intervención"
                        : "intervenciones"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab("history")}
                      className="inline-flex min-h-[44px] items-center px-1 font-display font-semibold tracking-wider text-gold-300 underline-offset-4 hover:underline"
                    >
                      Ver en historial →
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSaveActiveToDrive}
                      className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/60 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                    >
                      Guardar en Drive
                    </button>
                    <button
                      type="button"
                      onClick={handleExportActiveToSheets}
                      className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/60 px-4 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                    >
                      Exportar a Sheets
                    </button>
                    {!resumedSession && (
                      <button
                        type="button"
                        onClick={handleStartFreshConsultation}
                        className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/45 px-4 py-2 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:border-gold-400 hover:text-ivory"
                      >
                        Nueva consulta
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Entrada escrita siempre visible en la parte inferior de la sesión activa */}
        {activeTab === "session" && (
          <div className="shrink-0 border-t border-gold-700/35 bg-night-950/90 px-4 py-3 sm:px-5">
            {status !== "live" && !voiceAccess.canSendWrittenTurn ? (
              <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
                <p className="text-xs italic text-parch sm:text-sm">
                  Has completado tus consultas escritas de cortesía. El Pase «Círculo Lunar» abre consultas y voz sin límite.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    flushSaveCurrentSession();
                    teardownSession();
                    closeVoiceOracle();
                    openCheckout(DIGITAL_PASS_PLAN);
                  }}
                  className="min-h-[44px] shrink-0 rounded-xl bg-gold-500 px-4 py-2 text-center font-display text-xs font-bold uppercase tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                >
                  Desbloquear ({formatEuroPrice(DIGITAL_PASS_PLAN.price)})
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSendTextPrompt}
                className="space-y-1.5"
                noValidate
              >
                <div className="flex gap-2">
                  <label htmlFor="oracle-prompt-input" className="sr-only">
                    Escribe tu pregunta o reflexión para el Oráculo
                  </label>
                  <input
                    id="oracle-prompt-input"
                    type="text"
                    value={textDraft}
                    onChange={(e) => {
                      setTextDraft(e.target.value);
                      if (formError) setFormError("");
                    }}
                    disabled={sendingTurn}
                    placeholder={
                      status === "live"
                        ? "Susurra por escrito al Oráculo para que responda con su voz…"
                        : "Escribe una pregunta o reflexión para el Oráculo…"
                    }
                    className="min-h-[44px] flex-1 rounded-xl border border-gold-700/50 bg-night-900/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sendingTurn}
                    className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-gold-500 px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-night-950 transition-colors hover:bg-gold-400 disabled:opacity-50"
                  >
                    {sendingTurn ? "Consultando…" : "Enviar"}
                  </button>
                </div>
                {formError && (
                  <p className="text-xs text-rose-300" role="alert">
                    {formError}
                  </p>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
