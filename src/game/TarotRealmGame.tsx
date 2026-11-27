import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Volume2, VolumeX } from "lucide-react";
import { POSITIONS, shuffle, weaveReading, type DrawnCard, type TarotCardData } from "../data/tarot";
import { getCardFramingCrop, type CustomCardOverride } from "../data/customCards";
import { acquireScrollLock } from "../lib/scrollLock";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { buildCompletedThreeCardReading } from "../services/readingSheetExportService";
import CardFace from "../components/CardFace";
import { SanctuaryAudio } from "./ProceduralAudio";

type GamePhase = "TITLE" | "PLAYING" | "PAUSED" | "VICTORY" | "GAME_OVER";

interface HudSnapshot {
  act: number; // 1..3
  essencesInAct: number; // 0..3
  cardsAwakened: number; // 0..3
  lucidity: number; // 0..3
  harmonyScore: number;
  pulseCooldown: number; // 0..1 (0 = listo)
  bannerText: string;
}

const ARENA_RADIUS = 15.5;
const ESSENCES_PER_ACT = 3;

function buildCardBackTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 256, 384);
  grad.addColorStop(0, "#1c1330");
  grad.addColorStop(0.5, "#110b1f");
  grad.addColorStop(1, "#1c1330");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  ctx.strokeStyle = "#d9b36c";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 364);
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 212, 340);

  ctx.save();
  ctx.translate(128, 192);
  ctx.strokeStyle = "rgba(240, 212, 154, 0.75)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#d9b36c";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 44 : 16;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildCardFrontTexture(
  card: TarotCardData,
  art: CustomCardOverride | undefined,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext("2d")!;

  const drawFallback = () => {
    const g = ctx.createLinearGradient(0, 0, 512, 768);
    g.addColorStop(0, "#241a3a");
    g.addColorStop(0.55, "#171027");
    g.addColorStop(1, "#100a1c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 768);

    ctx.strokeStyle = "#d9b36c";
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, 480, 736);
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, 444, 700);

    ctx.fillStyle = "#f0d49a";
    ctx.font = "bold 52px Cinzel, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(card.numeral, 256, 118);

    ctx.strokeStyle = "rgba(217,179,108,0.65)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 365, 135, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#d9b36c";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 92 : 34;
      const x = 256 + Math.cos(a) * r;
      const y = 365 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#efe6d4";
    ctx.font = "bold 32px Cinzel, Georgia, serif";
    ctx.fillText(card.name.toUpperCase().slice(0, 22), 256, 650);

    ctx.fillStyle = "#9d8fb5";
    ctx.font = "italic 24px Georgia, serif";
    ctx.fillText(
      card.arcana === "major" ? "· Arcano Mayor ·" : `· ${card.element ?? "Arcano"} ·`,
      256,
      696
    );
  };

  drawFallback();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;

  if (art?.imageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.clearRect(0, 0, 512, 768);
      ctx.fillStyle = "#100a1c";
      ctx.fillRect(0, 0, 512, 768);

      const isSquareSheet = art.framing !== "full-bleed";

      if (isSquareSheet) {
        const crop = getCardFramingCrop(art.framing);
        const sx = img.width * crop.sx;
        const sy = img.height * crop.sy;
        const sw = img.width * crop.sw;
        const sh = img.height * crop.sh;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 768);
      } else {
        const targetRatio = 512 / 768;
        const imgRatio = img.width / Math.max(1, img.height);
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) * 0.5;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) * 0.5;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 768);
      }

      ctx.strokeStyle = "rgba(217, 179, 108, 0.78)";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 504, 760);
      tex.needsUpdate = true;
    };
    img.src = art.imageUrl;
  }

  return tex;
}

export default function TarotRealmGame() {
  const {
    isGameOpen,
    closeGame,
    resolvedDeck,
    getCardArt,
    openVoiceOracle,
    isVoiceOracleOpen,
  } = useCustomDeck();
  const { requestExportReadingToSheet, upsertSessionReading } = useWorkspace();

  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window === "undefined") return "TITLE";
    return new URLSearchParams(window.location.search).get("autostart") === "1"
      ? "PLAYING"
      : "TITLE";
  });
  const [runSeed, setRunSeed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [touchMode, setTouchMode] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    act: 1,
    essencesInAct: 0,
    cardsAwakened: 0,
    lucidity: 3,
    harmonyScore: 0,
    pulseCooldown: 0,
    bannerText: "Reúne 3 esencias elementales para despertar la Carta del Pasado",
  });

  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  const mutedRef = useRef<boolean>(muted);
  const audioRef = useRef<SanctuaryAudio | null>(null);
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const pulseTriggerRef = useRef<boolean>(false);

  useEffect(() => {
    phaseRef.current = phase;
    if (typeof document !== "undefined") {
      if (isGameOpen) {
        document.body.dataset.state =
          phase === "GAME_OVER" ? "gameover" : phase.toLowerCase();
      } else {
        delete document.body.dataset.state;
      }
    }
    return () => {
      if (typeof document !== "undefined" && !isGameOpen) {
        delete document.body.dataset.state;
      }
    };
  }, [isGameOpen, phase]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const coarse =
      window.matchMedia("(pointer: coarse)").matches ||
      "ontouchstart" in window ||
      window.innerWidth < 900;
    setTouchMode(coarse);
  }, [isGameOpen]);

  // Seleccionar 3 cartas para este ritual (priorizando cartas personalizadas del usuario)
  const ritualDrawn = useMemo<DrawnCard[]>(() => {
    void runSeed;
    const customPool = resolvedDeck.filter((c) => Boolean(getCardArt(c.id)));
    const otherPool = resolvedDeck.filter((c) => !getCardArt(c.id));
    let chosen: TarotCardData[] = [];
    if (customPool.length >= 2) {
      const twoCustom = shuffle(customPool).slice(0, 2);
      const oneAny = shuffle([...otherPool, ...customPool.filter((c) => !twoCustom.includes(c))])[0];
      chosen = shuffle([...twoCustom, oneAny]);
    } else {
      chosen = shuffle(resolvedDeck).slice(0, 3);
    }
    return chosen.map((card) => ({
      card,
      reversed: Math.random() < 0.25,
    }));
  }, [getCardArt, resolvedDeck, runSeed]);

  const ritualInterpretation = useMemo(
    () => (ritualDrawn.length === 3 ? weaveReading(ritualDrawn) : ""),
    [ritualDrawn]
  );

  const completedRitualReading = useMemo(() => {
    if (phase !== "VICTORY" || ritualDrawn.length !== 3) return null;
    return buildCompletedThreeCardReading({
      id: `SANT3D-${runSeed}`,
      completedAt: new Date(),
      drawn: ritualDrawn,
      synthesis: ritualInterpretation,
      question: "Ritual interactivo en el Santuario 3D de los Cuatro Elementos",
      personalNotes: `Armonía alcanzada: ${hud.harmonyScore} pts`,
    });
  }, [hud.harmonyScore, phase, ritualDrawn, ritualInterpretation, runSeed]);

  useEffect(() => {
    if (completedRitualReading) {
      upsertSessionReading(completedRitualReading);
    }
  }, [completedRitualReading, upsertSessionReading]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleStartRitual = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new SanctuaryAudio();
    }
    audioRef.current.unlock();
    audioRef.current.setMuted(mutedRef.current);
    setHud({
      act: 1,
      essencesInAct: 0,
      cardsAwakened: 0,
      lucidity: 3,
      harmonyScore: 0,
      pulseCooldown: 0,
      bannerText: "Acto I · Reúne 3 esencias para abrir el Arcano del Pasado",
    });
    setRunSeed((s) => s + 1);
    setPhase("PLAYING");
  }, []);

  const handleExitGame = useCallback(() => {
    audioRef.current?.dispose();
    audioRef.current = null;
    if (typeof document !== "undefined") {
      delete document.body.dataset.state;
    }
    setPhase("TITLE");
    closeGame();
  }, [closeGame]);

  const startRitualRef = useRef(handleStartRitual);
  const exitGameRef = useRef(handleExitGame);
  const toggleMuteRef = useRef(handleToggleMute);
  const getCardArtRef = useRef(getCardArt);
  const ritualDrawnRef = useRef(ritualDrawn);
  const voiceOracleOpenRef = useRef(isVoiceOracleOpen);
  const resetRunRef = useRef<(() => void) | null>(null);
  startRitualRef.current = handleStartRitual;
  exitGameRef.current = handleExitGame;
  toggleMuteRef.current = handleToggleMute;
  getCardArtRef.current = getCardArt;
  ritualDrawnRef.current = ritualDrawn;
  voiceOracleOpenRef.current = isVoiceOracleOpen;

  // Escena Three.js principal (se crea una sola vez al abrir el Santuario)
  useEffect(() => {
    if (!isGameOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const releaseScroll = acquireScrollLock();
    setWebglError(false);

    // Renderer + detección de software WebGL con respaldo seguro
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return () => {
        releaseScroll();
      };
    }
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")
      : "";
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererName);
    const afterDraw = () => {};

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0713);
    scene.fog = new THREE.FogExp2(0x0b0713, 0.024);

    // Entorno PBR (RoomEnvironment) para reflejos vivos en el oro celta y cristales
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      120
    );
    camera.position.set(0, 13.5, 16.5);
    camera.lookAt(0, 1, 0);

    // Iluminación atmosférica (clave cálida + hemisférica fría + luz de altar)
    const hemiLight = new THREE.HemisphereLight(0x8875b8, 0x120b1f, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdf9e, 2.2);
    keyLight.position.set(11, 18, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      const d = 18;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 48;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const altarLight = new THREE.PointLight(0xf0d49a, 2.6, 22, 1.6);
    altarLight.position.set(0, 3.6, 0);
    scene.add(altarLight);

    // Materiales compartidos
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x161026,
      roughness: 0.42,
      metalness: 0.25,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x211836,
      roughness: 0.65,
      metalness: 0.15,
    });
    const brushedGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b36c,
      roughness: 0.26,
      metalness: 0.88,
    });
    const radiantGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf8e7bd,
      emissive: 0xd9b36c,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.8,
    });

    // Suelo ceremonial circular con anillos astrales
    const floorGroup = new THREE.Group();
    const mainDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.8, ARENA_RADIUS + 1.4, 0.6, 64),
      obsidianMat
    );
    mainDisc.position.y = -0.3;
    mainDisc.receiveShadow = true;
    floorGroup.add(mainDisc);

    [5.2, 10.2, ARENA_RADIUS].forEach((r, idx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, idx === 2 ? 0.09 : 0.045, 12, 96),
        brushedGoldMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.02;
      floorGroup.add(ring);
    });
    scene.add(floorGroup);

    // Altar Central del Oráculo (9 piezas compuestas)
    const altarGroup = new THREE.Group();
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.0, 0.36, 8),
      darkStoneMat
    );
    basePlinth.position.y = 0.18;
    basePlinth.receiveShadow = true;
    altarGroup.add(basePlinth);

    const upperPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 2.2, 0.34, 8),
      obsidianMat
    );
    upperPlinth.position.y = 0.52;
    upperPlinth.receiveShadow = true;
    altarGroup.add(upperPlinth);

    const altarHalo = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.06, 12, 64),
      radiantGoldMat
    );
    altarHalo.rotation.x = Math.PI / 2;
    altarHalo.position.y = 0.7;
    altarGroup.add(altarHalo);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.15, 1.4, 6),
        brushedGoldMat
      );
      pillar.position.set(Math.cos(ang) * 2.2, 0.9, Math.sin(ang) * 2.2);
      pillar.castShadow = true;
      altarGroup.add(pillar);
    }

    const altarCoreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf8e7bd,
        emissive: 0xd9b36c,
        emissiveIntensity: 0.7,
        roughness: 0.12,
        metalness: 0.4,
      })
    );
    altarCoreCrystal.position.y = 2.1;
    altarGroup.add(altarCoreCrystal);
    scene.add(altarGroup);

    // 4 Santuarios Elementales (Agua, Fuego, Tierra, Viento — 6 piezas cada uno)
    const shrineDefs = [
      { pos: [0, -13.2], color: 0x38bdf8, label: "Agua" },
      { pos: [0, 13.2], color: 0xf97316, label: "Fuego" },
      { pos: [13.2, 0], color: 0xfbbf24, label: "Tierra" },
      { pos: [-13.2, 0], color: 0xc084fc, label: "Viento" },
    ];
    const shrineCrystals: THREE.Mesh[] = [];
    shrineDefs.forEach(({ pos, color }) => {
      const sg = new THREE.Group();
      sg.position.set(pos[0], 0, pos[1]);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.35, 0.5, 6),
        darkStoneMat
      );
      ped.position.y = 0.25;
      sg.add(ped);

      const colL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 2.4, 8),
        obsidianMat
      );
      colL.position.set(-0.68, 1.4, 0);
      sg.add(colL);

      const colR = colL.clone();
      colR.position.set(0.68, 1.4, 0);
      sg.add(colR);

      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.18, 0.26),
        brushedGoldMat
      );
      arch.position.y = 2.65;
      sg.add(arch);

      const gemMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.65,
        roughness: 0.18,
        metalness: 0.3,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), gemMat);
      gem.position.y = 1.65;
      sg.add(gem);
      shrineCrystals.push(gem);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.035, 8, 32),
        brushedGoldMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.52;
      sg.add(ring);

      sg.lookAt(0, 0, 0);
      scene.add(sg);
    });

    // InstancedMesh de 140 fragmentos estelares flotando alrededor del santuario
    const starCount = 140;
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xf0d49a,
      emissive: 0xd9b36c,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    const starInstanced = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const ang = (i / starCount) * Math.PI * 2 + (i % 7) * 0.2;
      const dist = 17.2 + (i % 9) * 1.4;
      const y = 0.6 + (i % 11) * 0.85;
      dummy.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
      dummy.rotation.set(i * 0.4, i * 0.7, 0);
      const sc = 0.6 + (i % 4) * 0.35;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      starInstanced.setMatrixAt(i, dummy.matrix);
    }
    starInstanced.instanceMatrix.needsUpdate = true;
    starInstanced.computeBoundingSphere();
    scene.add(starInstanced);

    // Avatar del Buscador Astral (7 piezas compuestas)
    const seeker = new THREE.Group();
    seeker.position.set(0, 0, 5.2);

    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x312352,
      roughness: 0.52,
      metalness: 0.2,
    });
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 1.35, 16),
      cloakMat
    );
    cloak.position.y = 0.72;
    cloak.castShadow = true;
    seeker.add(cloak);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.065, 10, 24),
      brushedGoldMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.24;
    seeker.add(collar);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xf6ebd8,
        roughness: 0.35,
      })
    );
    head.position.y = 1.54;
    head.castShadow = true;
    seeker.add(head);

    const crownHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.025, 8, 32),
      radiantGoldMat
    );
    crownHalo.position.y = 1.62;
    seeker.add(crownHalo);

    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfff3d1,
        emissive: 0xf0d49a,
        emissiveIntensity: 1.1,
      })
    );
    lantern.position.set(0.56, 1.35, 0.32);
    seeker.add(lantern);

    const seekerFootRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.66, 32),
      new THREE.MeshBasicMaterial({
        color: 0xd9b36c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    seekerFootRing.rotation.x = -Math.PI / 2;
    seekerFootRing.position.y = 0.03;
    seeker.add(seekerFootRing);

    const pulseWaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.05, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf8e7bd,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    pulseWaveMesh.rotation.x = -Math.PI / 2;
    pulseWaveMesh.position.y = 0.08;
    scene.add(pulseWaveMesh);

    scene.add(seeker);

    // 3 Monolitos 3D con las cartas personalizadas del ritual (Pasado, Presente, Futuro)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const backTexture = buildCardBackTexture(maxAniso);
    const frontTextures: THREE.CanvasTexture[] = [];

    interface MonolithEntity {
      group: THREE.Group;
      frontPlane: THREE.Mesh;
      frontMat: THREE.MeshStandardMaterial;
      beaconMat: THREE.MeshBasicMaterial;
      homePos: THREE.Vector3;
      altarPos: THREE.Vector3;
      unsealed: boolean;
      awakened: boolean;
      flyProgress: number;
    }

    const monolithAngles = [-Math.PI * 0.65, 0, Math.PI * 0.65];
    const altarSlots = [
      new THREE.Vector3(-1.55, 2.25, -0.35),
      new THREE.Vector3(0, 2.55, -0.65),
      new THREE.Vector3(1.55, 2.25, -0.35),
    ];

    const monoliths: MonolithEntity[] = ritualDrawnRef.current.map((drawnItem, idx) => {
      const g = new THREE.Group();
      const ang = monolithAngles[idx];
      const home = new THREE.Vector3(
        Math.cos(ang) * 9.2,
        1.85,
        Math.sin(ang) * 9.2
      );
      g.position.copy(home);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 2.34, 0.08),
        brushedGoldMat
      );
      frame.castShadow = true;
      g.add(frame);

      const frontTex = buildCardFrontTexture(
        drawnItem.card,
        getCardArtRef.current(drawnItem.card.id),
        maxAniso
      );
      frontTextures.push(frontTex);

      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.32,
        metalness: 0.08,
      });
      const frontPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.46, 2.22),
        frontMat
      );
      frontPlane.position.z = 0.045;
      if (drawnItem.reversed) {
        frontPlane.rotation.z = Math.PI;
      }
      g.add(frontPlane);

      const backPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.46, 2.22),
        new THREE.MeshStandardMaterial({
          map: backTexture,
          roughness: 0.38,
          metalness: 0.2,
        })
      );
      backPlane.rotation.y = Math.PI;
      backPlane.position.z = -0.045;
      g.add(backPlane);

      const crest = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        radiantGoldMat
      );
      crest.position.y = 1.42;
      g.add(crest);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x6f5f92,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      });
      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.32, 36),
        beaconMat
      );
      beacon.rotation.x = -Math.PI / 2;
      beacon.position.y = -1.8;
      g.add(beacon);

      g.userData.monolithIndex = idx;
      scene.add(g);

      return {
        group: g,
        frontPlane,
        frontMat,
        beaconMat,
        homePos: home,
        altarPos: altarSlots[idx],
        unsealed: false,
        awakened: false,
        flyProgress: 0,
      };
    });

    // Orbes de Esencia Elemental (3 activos a la vez)
    interface EssenceOrb {
      group: THREE.Group;
      active: boolean;
      phaseOffset: number;
    }
    const essenceOrbs: EssenceOrb[] = Array.from({ length: 3 }, (_, i) => {
      const og = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.9,
          roughness: 0.15,
        })
      );
      og.add(core);
      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.03, 8, 24),
        radiantGoldMat
      );
      og.add(orbit);
      scene.add(og);
      return { group: og, active: false, phaseOffset: i * 2.1 };
    });

    const spawnEssenceWave = (actNum: number) => {
      const colors = [0x38bdf8, 0x4ade80, 0xfbbf24];
      const tint = colors[(actNum - 1) % colors.length];
      essenceOrbs.forEach((orb, idx) => {
        const ang =
          Math.random() * Math.PI * 2 + (idx * (Math.PI * 2)) / 3;
        const r = 4.6 + Math.random() * 8.2;
        orb.group.position.set(Math.cos(ang) * r, 0.95, Math.sin(ang) * r);
        const coreMesh = orb.group.children[0] as THREE.Mesh;
        const mat = coreMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(tint);
        mat.emissive.setHex(tint);
        orb.active = true;
        orb.group.visible = true;
      });
    };

    // Sombras del Velo (enemigos con telegrafía clara antes de embestir)
    interface ShadowGuardian {
      group: THREE.Group;
      telegraphRing: THREE.Mesh;
      telegraphMat: THREE.MeshBasicMaterial;
      active: boolean;
      state: "patrol" | "windup" | "dash" | "stunned";
      timer: number;
      dashDir: THREE.Vector3;
    }

    const shadowMat = new THREE.MeshStandardMaterial({
      color: 0x1c0d24,
      emissive: 0x9f1239,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const crimsonRingMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.8,
      roughness: 0.25,
    });

    const shadows: ShadowGuardian[] = Array.from({ length: 3 }, (_, idx) => {
      const sg = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.48, 0),
        shadowMat
      );
      core.position.y = 0.95;
      core.castShadow = true;
      sg.add(core);

      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.04, 8, 28),
        crimsonRingMat
      );
      r1.position.y = 0.95;
      sg.add(r1);

      const r2 = r1.clone();
      r2.rotation.x = Math.PI / 2;
      sg.add(r2);

      const teleMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const teleRing = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.85, 32),
        teleMat
      );
      teleRing.rotation.x = -Math.PI / 2;
      teleRing.position.y = 0.04;
      sg.add(teleRing);

      const startAng = (idx * Math.PI * 2) / 3 + 0.5;
      sg.position.set(Math.cos(startAng) * 11.5, 0, Math.sin(startAng) * 11.5);
      scene.add(sg);

      return {
        group: sg,
        telegraphRing: teleRing,
        telegraphMat: teleMat,
        active: idx === 0,
        state: "patrol",
        timer: 1.8 + idx * 0.9,
        dashDir: new THREE.Vector3(),
      };
    });

    // Pool de partículas sin asignaciones por fotograma
    const PARTICLE_COUNT = 120;
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pVelocities = new Float32Array(PARTICLE_COUNT * 3);
    const pLife = new Float32Array(PARTICLE_COUNT);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xf8e7bd,
      size: 0.24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particlePoints = new THREE.Points(pGeo, pMat);
    particlePoints.frustumCulled = false;
    scene.add(particlePoints);
    let pCursor = 0;

    const emitBurst = (origin: THREE.Vector3, count = 24) => {
      for (let i = 0; i < count; i++) {
        const idx = pCursor % PARTICLE_COUNT;
        pCursor++;
        pPositions[idx * 3] = origin.x;
        pPositions[idx * 3 + 1] = origin.y + 0.7;
        pPositions[idx * 3 + 2] = origin.z;
        const a = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 4.5;
        pVelocities[idx * 3] = Math.cos(a) * sp;
        pVelocities[idx * 3 + 1] = 1.5 + Math.random() * 3.6;
        pVelocities[idx * 3 + 2] = Math.sin(a) * sp;
        pLife[idx] = 0.65 + Math.random() * 0.35;
      }
      pGeo.attributes.position.needsUpdate = true;
    };

    // Estado interno mutable del bucle de juego (60fps sin re-renderizar React cada frame)
    let act = 1;
    let essencesInAct = 0;
    let cardsAwakened = 0;
    let lucidity = 3;
    let harmonyScore = 0;
    let invulnTimer = 0;
    let pulseCooldown = 0;
    let pulseAnim = 0;
    let hitstopTimer = 0;
    let shakeIntensity = 0;
    let bannerText = "Acto I · Reúne 3 esencias para abrir el Arcano del Pasado";

    spawnEssenceWave(1);
    shadows.forEach((s, idx) => {
      s.active = idx === 0;
      s.group.visible = s.active;
    });

    const syncHud = () => {
      setHud({
        act,
        essencesInAct,
        cardsAwakened,
        lucidity,
        harmonyScore,
        pulseCooldown: Math.max(0, Math.min(1, pulseCooldown / 2.4)),
        bannerText,
      });
    };

    let victoryTimerId: number | null = null;
    const scratchVecA = new THREE.Vector3();
    const scratchVecB = new THREE.Vector3();
    const monolithTargets = monoliths.map((m) => m.group);

    resetRunRef.current = () => {
      if (victoryTimerId !== null) {
        window.clearTimeout(victoryTimerId);
        victoryTimerId = null;
      }
      act = 1;
      essencesInAct = 0;
      cardsAwakened = 0;
      lucidity = 3;
      harmonyScore = 0;
      invulnTimer = 0;
      pulseCooldown = 0;
      pulseAnim = 0;
      hitstopTimer = 0;
      shakeIntensity = 0;
      bannerText = "Acto I · Reúne 3 esencias para abrir el Arcano del Pasado";

      seeker.position.set(0, 0, 5.2);
      seeker.rotation.set(0, 0, 0);
      seeker.visible = true;

      pLife.fill(0);
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        pPositions[i * 3 + 1] = -999;
      }
      pGeo.attributes.position.needsUpdate = true;

      frontTextures.forEach((t) => t.dispose());
      frontTextures.length = 0;
      monoliths.forEach((m, idx) => {
        const nextDrawn = ritualDrawnRef.current[idx];
        if (nextDrawn) {
          const nextTex = buildCardFrontTexture(
            nextDrawn.card,
            getCardArtRef.current(nextDrawn.card.id),
            maxAniso
          );
          frontTextures.push(nextTex);
          m.frontMat.map = nextTex;
          m.frontMat.needsUpdate = true;
          m.frontPlane.rotation.z = nextDrawn.reversed ? Math.PI : 0;
        }
        m.group.position.copy(m.homePos);
        m.group.rotation.set(0, 0, 0);
        m.group.scale.setScalar(1);
        m.unsealed = false;
        m.awakened = false;
        m.flyProgress = 0;
        m.beaconMat.color.setHex(0x6f5f92);
        m.beaconMat.opacity = 0.45;
      });

      shadows.forEach((s, idx) => {
        s.active = idx === 0;
        s.group.visible = s.active;
        s.state = "patrol";
        s.timer = 1.8 + idx * 0.9;
        s.telegraphMat.opacity = 0;
        const startAng = (idx * Math.PI * 2) / 3 + 0.5;
        s.group.position.set(Math.cos(startAng) * 11.5, 0, Math.sin(startAng) * 11.5);
      });

      spawnEssenceWave(1);
      syncHud();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const awakenMonolith = (idx: number) => {
      const m = monoliths[idx];
      if (!m || !m.unsealed || m.awakened) return;
      m.awakened = true;
      cardsAwakened++;
      harmonyScore += 300;
      hitstopTimer = 0.06;
      shakeIntensity = 0.32;
      emitBurst(m.group.position, 34);
      audioRef.current?.playCardAwaken();

      if (cardsAwakened >= 3) {
        bannerText = "¡Los tres Arcanos han despertado en el Altar!";
        syncHud();
        audioRef.current?.playVictoryRitual();
        victoryTimerId = window.setTimeout(() => {
          setPhase("VICTORY");
        }, 900);
      } else {
        act = cardsAwakened + 1;
        essencesInAct = 0;
        spawnEssenceWave(act);
        shadows.forEach((s, sIdx) => {
          s.active = sIdx < act;
          s.group.visible = s.active;
        });
        const posLabel = POSITIONS[act - 1];
        bannerText = `Acto ${act === 2 ? "II" : "III"} · Reúne 3 esencias para abrir el Arcano del ${posLabel}`;
        syncHud();
      }
    };

    const triggerAstralPulse = () => {
      if (phaseRef.current !== "PLAYING" || pulseCooldown > 0) return;
      pulseCooldown = 2.4;
      pulseAnim = 0.48;
      pulseWaveMesh.position.set(seeker.position.x, 0.1, seeker.position.z);
      audioRef.current?.playAstralPulse();

      // Disipar sombras cercanas
      let dispelled = 0;
      shadows.forEach((s) => {
        if (!s.active) return;
        const dist = s.group.position.distanceTo(seeker.position);
        if (dist < 4.6) {
          s.state = "stunned";
          s.timer = 2.6;
          s.telegraphMat.opacity = 0;
          scratchVecA
            .copy(s.group.position)
            .sub(seeker.position)
            .setY(0)
            .normalize();
          s.group.position.addScaledVector(scratchVecA, 3.2);
          emitBurst(s.group.position, 20);
          dispelled++;
        }
      });

      if (dispelled > 0) {
        harmonyScore += dispelled * 150;
        hitstopTimer = 0.055;
        shakeIntensity = 0.28;
        bannerText = `¡Pulso Astral! +${dispelled * 150} Armonía`;
      }

      // También despierta un monolito desbloqueado cercano
      monoliths.forEach((m, idx) => {
        if (
          m.unsealed &&
          !m.awakened &&
          m.group.position.distanceTo(seeker.position) < 3.4
        ) {
          awakenMonolith(idx);
        }
      });

      syncHud();
    };

    // Entradas de teclado (held vs edge-triggered) y raycasting táctil/ratón
    const heldKeys = new Set<string>();
    const clearHeldInputs = () => {
      heldKeys.clear();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        heldKeys.clear();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        voiceOracleOpenRef.current ||
        document.querySelector('[role="dialog"]') ||
        (e.target instanceof HTMLElement &&
          (e.target.tagName === "INPUT" ||
            e.target.tagName === "TEXTAREA" ||
            e.target.tagName === "SELECT" ||
            e.target.isContentEditable))
      ) {
        heldKeys.clear();
        return;
      }
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (phaseRef.current === "TITLE" && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        startRitualRef.current();
        return;
      }

      if (e.code === "Escape" || e.code === "KeyP") {
        if (phaseRef.current === "PLAYING") {
          setPhase("PAUSED");
        } else if (phaseRef.current === "PAUSED") {
          setPhase("PLAYING");
        } else if (e.code === "Escape") {
          exitGameRef.current();
        }
        return;
      }

      if (e.code === "KeyH") {
        setDockCollapsed((c) => !c);
        return;
      }

      if (e.code === "KeyM") {
        toggleMuteRef.current();
        return;
      }

      if (e.code === "Space" || e.code === "KeyE") {
        e.preventDefault();
        triggerAstralPulse();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const onCanvasPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== "PLAYING") return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(monolithTargets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && typeof obj.userData.monolithIndex !== "number") {
          obj = obj.parent;
        }
        if (obj && typeof obj.userData.monolithIndex === "number") {
          const idx = obj.userData.monolithIndex as number;
          if (monoliths[idx].unsealed && !monoliths[idx].awakened) {
            awakenMonolith(idx);
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearHeldInputs);
    document.addEventListener("visibilitychange", onVisibilityChange);
    renderer.domElement.addEventListener("pointerdown", onCanvasPointerDown);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Bucle principal de animación con dt acotado
    const loopStartMs = performance.now();
    let prevFrameMs = loopStartMs;
    const camTarget = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    let hudTick = 0;
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const nowMs = performance.now();
      const rawDt = Math.max(0, (nowMs - prevFrameMs) / 1000);
      prevFrameMs = nowMs;
      const dt = Math.min(rawDt, 0.05);
      const elapsed = (nowMs - loopStartMs) / 1000;

      if (pulseTriggerRef.current) {
        pulseTriggerRef.current = false;
        triggerAstralPulse();
      }

      // Animaciones ambientales siempre vivas
      altarCoreCrystal.rotation.y = elapsed * 0.9;
      altarCoreCrystal.position.y = 2.1 + Math.sin(elapsed * 2.2) * 0.14;
      shrineCrystals.forEach((gem, i) => {
        gem.rotation.y = elapsed * 1.1 + i;
        gem.position.y = 1.65 + Math.sin(elapsed * 2 + i) * 0.12;
      });
      starInstanced.rotation.y = elapsed * 0.035;

      // Actualizar partículas del pool
      let anyParticleAlive = false;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        if (pLife[i] > 0) {
          anyParticleAlive = true;
          pLife[i] -= dt;
          if (pLife[i] <= 0) {
            pPositions[i * 3 + 1] = -999;
          } else {
            pPositions[i * 3] += pVelocities[i * 3] * dt;
            pPositions[i * 3 + 1] += pVelocities[i * 3 + 1] * dt;
            pPositions[i * 3 + 2] += pVelocities[i * 3 + 2] * dt;
            pVelocities[i * 3 + 1] -= 6.5 * dt;
          }
        }
      }
      if (anyParticleAlive) {
        pGeo.attributes.position.needsUpdate = true;
      }

      // En pantalla de título, victoria, pausa o diálogo del Oráculo: órbita suave sin avanzar combate
      if (phaseRef.current !== "PLAYING" || voiceOracleOpenRef.current) {
        if (voiceOracleOpenRef.current) {
          heldKeys.clear();
        }
        const orbitAng = elapsed * 0.22;
        camera.position.set(
          Math.sin(orbitAng) * 16.5,
          10.8 + Math.sin(elapsed * 0.5) * 0.8,
          Math.cos(orbitAng) * 16.5
        );
        camera.lookAt(0, 1.8, 0);

        monoliths.forEach((m, i) => {
          if (!m.awakened) {
            m.group.rotation.y = elapsed * 0.55 + i * 2;
            m.group.position.y = m.homePos.y + Math.sin(elapsed * 1.8 + i) * 0.2;
          }
        });

        renderer.render(scene, camera);
        afterDraw();
        return;
      }

      if (hitstopTimer > 0) {
        hitstopTimer -= dt;
        renderer.render(scene, camera);
        afterDraw();
        return;
      }

      // Movimiento del Buscador (Teclado WASD/Flechas + Joystick Táctil)
      let moveX = joyVecRef.current.x;
      let moveZ = joyVecRef.current.y;
      if (heldKeys.has("KeyW") || heldKeys.has("ArrowUp")) moveZ -= 1;
      if (heldKeys.has("KeyS") || heldKeys.has("ArrowDown")) moveZ += 1;
      if (heldKeys.has("KeyA") || heldKeys.has("ArrowLeft")) moveX -= 1;
      if (heldKeys.has("KeyD") || heldKeys.has("ArrowRight")) moveX += 1;

      const moveLen = Math.hypot(moveX, moveZ);
      if (moveLen > 0.01) {
        const nx = moveX / Math.max(1, moveLen);
        const nz = moveZ / Math.max(1, moveLen);
        const speed = 7.4;
        seeker.position.x += nx * speed * dt;
        seeker.position.z += nz * speed * dt;

        // Limitar al radio del santuario y fuera del plinto central
        const radial = Math.hypot(seeker.position.x, seeker.position.z);
        if (radial > ARENA_RADIUS - 0.7) {
          const clampScale = (ARENA_RADIUS - 0.7) / radial;
          seeker.position.x *= clampScale;
          seeker.position.z *= clampScale;
        } else if (radial < 3.15 && radial > 0.001) {
          const pushOut = 3.15 / radial;
          seeker.position.x *= pushOut;
          seeker.position.z *= pushOut;
        }

        const targetYaw = Math.atan2(nx, nz);
        const diff =
          ((targetYaw - seeker.rotation.y + Math.PI * 3) % (Math.PI * 2)) -
          Math.PI;
        seeker.rotation.y += diff * Math.min(1, dt * 12);
      }

      crownHalo.rotation.z = elapsed * 1.6;
      lantern.position.y = 1.35 + Math.sin(elapsed * 4) * 0.08;

      if (invulnTimer > 0) {
        invulnTimer -= dt;
        seeker.visible = Math.floor(invulnTimer * 16) % 2 === 0;
      } else {
        seeker.visible = true;
      }

      if (pulseCooldown > 0) {
        pulseCooldown = Math.max(0, pulseCooldown - dt);
      }

      if (pulseAnim > 0) {
        pulseAnim = Math.max(0, pulseAnim - dt);
        const t = 1 - pulseAnim / 0.48;
        pulseWaveMesh.scale.setScalar(1 + t * 4.2);
        (pulseWaveMesh.material as THREE.MeshBasicMaterial).opacity =
          (1 - t) * 0.85;
      } else {
        (pulseWaveMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Colisión con Esencias Elementales
      essenceOrbs.forEach((orb, idx) => {
        if (!orb.active) return;
        orb.group.rotation.y = elapsed * 2.2 + orb.phaseOffset;
        orb.group.position.y =
          0.95 + Math.sin(elapsed * 3 + orb.phaseOffset) * 0.16;

        const dx = orb.group.position.x - seeker.position.x;
        const dz = orb.group.position.z - seeker.position.z;
        if (dx * dx + dz * dz < 1.35 * 1.35) {
          orb.active = false;
          orb.group.visible = false;
          essencesInAct++;
          harmonyScore += 100;
          emitBurst(orb.group.position, 18);
          audioRef.current?.playEssencePickup(idx);

          if (essencesInAct >= ESSENCES_PER_ACT) {
            const targetMonolith = monoliths[act - 1];
            if (targetMonolith && !targetMonolith.unsealed) {
              targetMonolith.unsealed = true;
              targetMonolith.beaconMat.color.setHex(0xf0d49a);
              targetMonolith.beaconMat.opacity = 0.9;
              bannerText = `¡Arcano del ${POSITIONS[act - 1]} desbloqueado! Acércate o tócalo para revelarlo`;
            }
          }
          syncHud();
        }
      });

      // Actualizar Monolitos de Cartas 3D
      monoliths.forEach((m, idx) => {
        if (m.awakened) {
          m.flyProgress = Math.min(1, m.flyProgress + dt * 1.4);
          const ease = 1 - Math.pow(1 - m.flyProgress, 3);
          m.group.position.lerpVectors(m.homePos, m.altarPos, ease);
          m.group.scale.setScalar(1 - ease * 0.32);
          m.group.lookAt(camera.position.x, m.group.position.y, camera.position.z);
          m.beaconMat.opacity = 0;
        } else {
          m.group.position.y =
            m.homePos.y + Math.sin(elapsed * 2 + idx * 1.7) * 0.18;
          m.group.rotation.y = m.unsealed
            ? Math.atan2(
                camera.position.x - m.group.position.x,
                camera.position.z - m.group.position.z
              )
            : elapsed * 0.6 + idx;

          if (m.unsealed) {
            const dx = m.group.position.x - seeker.position.x;
            const dz = m.group.position.z - seeker.position.z;
            if (dx * dx + dz * dz < 2.05 * 2.05) {
              awakenMonolith(idx);
            }
          }
        }
      });

      // IA de Sombras del Velo con telegrafía de carga antes de embestir
      shadows.forEach((s, idx) => {
        if (!s.active) return;
        s.group.children[1].rotation.z = elapsed * 2.5 + idx;
        s.group.children[2].rotation.y = -elapsed * 2.2;

        s.timer -= dt;
        scratchVecA
          .copy(seeker.position)
          .sub(s.group.position)
          .setY(0);
        const dist = scratchVecA.length();

        if (s.state === "stunned") {
          if (s.timer <= 0) {
            s.state = "patrol";
            s.timer = 1.6;
          }
        } else if (s.state === "patrol") {
          if (dist > 0.2) {
            scratchVecA.normalize();
            const patrolSpeed = 2.1 + act * 0.45;
            s.group.position.addScaledVector(scratchVecA, patrolSpeed * dt);
          }
          if (s.timer <= 0 && dist < 8.5) {
            s.state = "windup";
            s.timer = 0.65;
            s.dashDir.copy(scratchVecA.normalize());
          }
        } else if (s.state === "windup") {
          const p = 1 - Math.max(0, s.timer / 0.65);
          s.telegraphMat.opacity = 0.35 + p * 0.55;
          s.telegraphRing.scale.setScalar(0.8 + p * 1.15);
          if (s.timer <= 0) {
            s.state = "dash";
            s.timer = 0.45;
            s.telegraphMat.opacity = 0;
          }
        } else if (s.state === "dash") {
          const dashSpeed = 9.2 + act * 1.1;
          s.group.position.addScaledVector(s.dashDir, dashSpeed * dt);
          if (s.timer <= 0) {
            s.state = "patrol";
            s.timer = Math.max(1.2, 2.5 - act * 0.3);
          }
        }

        // Mantener sombras fuera del altar central y dentro de la arena
        const sRad = Math.hypot(s.group.position.x, s.group.position.z);
        if (sRad > ARENA_RADIUS - 0.8) {
          s.group.position.multiplyScalar((ARENA_RADIUS - 0.8) / sRad);
        } else if (sRad < 3.4 && sRad > 0.001) {
          s.group.position.multiplyScalar(3.4 / sRad);
        }

        // Daño al jugador
        const hitDx = s.group.position.x - seeker.position.x;
        const hitDz = s.group.position.z - seeker.position.z;
        if (invulnTimer <= 0 && hitDx * hitDx + hitDz * hitDz < 1.05 * 1.05) {
          lucidity = Math.max(0, lucidity - 1);
          invulnTimer = 1.6;
          shakeIntensity = 0.42;
          hitstopTimer = 0.05;
          audioRef.current?.playShadowHit();
          emitBurst(seeker.position, 22);

          if (lucidity <= 0) {
            seeker.visible = true;
            syncHud();
            setPhase("GAME_OVER");
          } else {
            bannerText = "Una Sombra rozó tu aura · Usa Espacio / Pulso para disiparlas";
            syncHud();
          }
        }
      });

      // Seguimiento amortiguado de cámara en tercera persona + sacudida (camera shake)
      desiredCamPos.set(
        seeker.position.x * 0.55,
        11.8,
        seeker.position.z * 0.55 + 11.8
      );
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 5.2));
      scratchVecB.set(
        seeker.position.x * 0.5,
        1.1,
        seeker.position.z * 0.5
      );
      camTarget.lerp(scratchVecB, Math.min(1, dt * 7));

      if (shakeIntensity > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * shakeIntensity;
        shakeIntensity *= Math.pow(0.04, dt);
      } else {
        shakeIntensity = 0;
      }

      camera.lookAt(camTarget);

      hudTick += dt;
      if (hudTick > 0.14) {
        hudTick = 0;
        syncHud();
      }

      renderer.render(scene, camera);
      afterDraw();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      resetRunRef.current = null;
      cancelAnimationFrame(rafId);
      if (victoryTimerId !== null) {
        window.clearTimeout(victoryTimerId);
      }
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearHeldInputs);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener(
        "pointerdown",
        onCanvasPointerDown
      );
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);

      backTexture.dispose();
      frontTextures.forEach((t) => t.dispose());
      envTex.dispose();
      pmrem.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      releaseScroll();
    };
  }, [isGameOpen]);

  // Reiniciar entidades y texturas sin destruir el contexto WebGL cuando cambia runSeed
  useEffect(() => {
    if (!isGameOpen || runSeed === 0) return;
    resetRunRef.current?.();
  }, [isGameOpen, runSeed]);

  if (!isGameOpen) return null;

  // Manejadores del Joystick Virtual Móvil
  const handleJoyStart = (e: React.TouchEvent | React.PointerEvent) => {
    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as React.PointerEvent).clientX;
    const clientY =
      "touches" in e ? e.touches[0].clientY : (e as React.PointerEvent).clientY;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOriginRef.current = { x: cx, y: cy };
    updateJoyFromPoint(clientX, clientY);
  };

  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const orig = joyOriginRef.current;
    if (!orig) return;
    const maxR = 38;
    const dx = clientX - orig.x;
    const dy = clientY - orig.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }
    joyVecRef.current = { x: kx / maxR, y: ky / maxR };
  };

  const handleJoyEnd = () => {
    joyOriginRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
  };

  return createPortal(
    <div
      data-tarot-sanctuary="true"
      className="fixed inset-0 z-[90] h-[100dvh] w-full select-none overflow-hidden bg-[#0b0713] text-ivory"
      role="application"
      aria-label="Santuario 3D de los Cuatro Elementos"
    >
      {/* Lienzo WebGL aislado sin hijos React */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* HUD Superior Ligero (sin backdrop-filter sobre WebGL) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 sm:p-5">
        {phase === "PLAYING" ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-gold-600/45 bg-[#100a1c]/92 px-3.5 py-2 shadow-lg">
            <div>
              <span className="block font-display text-[11px] uppercase tracking-[0.2em] text-gold-400">
                Acto {hud.act}/3 · {POSITIONS[hud.act - 1]}
              </span>
              <span className="font-display text-sm font-bold tabular-nums text-ivory">
                Esencias {hud.essencesInAct}/{ESSENCES_PER_ACT} · Cartas {hud.cardsAwakened}/3
              </span>
            </div>

            <div className="h-6 w-px bg-gold-700/40" />

            <div className="flex items-center gap-1" aria-label={`Lucidez ${hud.lucidity} de 3`}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`text-base ${
                    i < hud.lucidity ? "text-gold-300" : "text-plum-400/35"
                  }`}
                >
                  ✦
                </span>
              ))}
            </div>

            <div className="hidden sm:block">
              <span className="font-display text-xs font-bold tabular-nums text-gold-300">
                {hud.harmonyScore} pts
              </span>
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Controles rápidos de esquina (siempre táctiles >= 44px) */}
        <div className="pointer-events-auto flex items-center gap-2">
          {phase === "PLAYING" && (
            <>
              <button
                type="button"
                aria-pressed={touchMode}
                onClick={() => setTouchMode((t) => !t)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-gold-600/45 bg-[#100a1c]/92 px-3 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-plum-300 hover:text-gold-300"
                title="Alternar mandos táctiles"
              >
                {touchMode ? "Táctil ON" : "Táctil"}
              </button>
              <button
                type="button"
                onClick={() => setPhase("PAUSED")}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-600/45 bg-[#100a1c]/92 font-display text-xs font-bold text-gold-300 hover:bg-gold-500 hover:text-night-950"
                aria-label="Pausar ritual"
              >
                ❚❚
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleToggleMute}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-600/45 bg-[#100a1c]/92 text-gold-300 hover:bg-gold-500 hover:text-night-950"
            aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleExitGame}
            className="flex min-h-[44px] items-center justify-center rounded-xl border border-gold-600/45 bg-[#100a1c]/92 px-3.5 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-ivory hover:border-gold-400 hover:text-gold-300"
          >
            Salir ✕
          </button>
        </div>
      </header>

      {/* Aviso diegético de objetivo actual durante el juego */}
      {phase === "PLAYING" && (
        <div className="pointer-events-none absolute inset-x-4 top-20 z-10 flex justify-center sm:top-20">
          <p className="rounded-lg border border-gold-700/40 bg-[#100a1c]/88 px-4 py-1.5 text-center font-body text-base italic text-gold-200 sm:text-lg">
            {hud.bannerText}
          </p>
        </div>
      )}

      {/* Mandos táctiles ergonómicos para móvil (zona natural de los pulgares) */}
      {phase === "PLAYING" && touchMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex items-end justify-between px-5 sm:bottom-20 sm:px-8">
          {/* Joystick izquierdo */}
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              handleJoyStart(e);
            }}
            onPointerMove={(e) => {
              if (joyOriginRef.current) {
                updateJoyFromPoint(e.clientX, e.clientY);
              }
            }}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-gold-500/50 bg-[#100a1c]/85"
            aria-label="Joystick de movimiento"
          >
            <div
              ref={joyKnobRef}
              className="h-12 w-12 rounded-full border border-gold-300 bg-gold-500/80 shadow-md will-change-transform"
            />
          </div>

          {/* Botón derecho: Pulso Astral */}
          <button
            type="button"
            onClick={() => {
              pulseTriggerRef.current = true;
            }}
            disabled={hud.pulseCooldown > 0}
            className="pointer-events-auto flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-gold-400 bg-gold-500 font-display text-[11px] font-black uppercase tracking-wider text-night-950 shadow-lg active:scale-95 disabled:opacity-45"
          >
            <span>✦</span>
            <span>Pulso</span>
          </button>
        </div>
      )}

      {/* Dock inferior plegable (H) */}
      {phase === "PLAYING" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-gold-700/45 bg-[#100a1c]/92 px-3.5 py-2 text-xs text-parch">
            {!dockCollapsed && (
              <span className="hidden sm:inline font-display text-[11px] uppercase tracking-[0.16em] text-plum-300">
                WASD Mover · Espacio Pulso Astral · Click Carta · M Sonido
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                openVoiceOracle({
                  title: "Oráculo en el Santuario 3D",
                  drawnCards: ritualDrawn.slice(0, Math.max(1, hud.cardsAwakened)),
                  question: "Guíame durante mi travesía por el Santuario de los Cuatro Elementos",
                })
              }
              className="min-h-[44px] rounded-lg border border-gold-500/60 bg-gold-500/15 px-3.5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-gold-300 hover:bg-gold-500 hover:text-night-950"
            >
              Voz del Oráculo
            </button>
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="hidden sm:inline-flex min-h-[44px] items-center px-2.5 font-display text-[11px] uppercase tracking-wider text-plum-300 hover:text-ivory"
              title="Plegar ayuda (H)"
            >
              {dockCollapsed ? "Controles ▴" : "Ocultar ▾"}
            </button>
          </div>
        </div>
      )}

      {/* RESPALDO SI WEBGL NO ESTÁ DISPONIBLE */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0713]/95 p-6 text-center">
          <div className="max-w-md rounded-2xl border border-gold-500/50 bg-[#100a1c] p-7 shadow-2xl">
            <p className="font-display text-xs font-bold uppercase tracking-[0.22em] text-gold-400">
              Santuario 3D · Aceleración gráfica requerida
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-ivory">
              Tu navegador no pudo abrir el lienzo WebGL
            </h3>
            <p className="mt-3 text-base italic text-parch">
              Puedes seguir disfrutando de tus tiradas, el Códice de 78 arcanos y
              la Cámara de Voz en vivo sin interrupciones.
            </p>
            <button
              type="button"
              onClick={handleExitGame}
              className="mt-6 min-h-[48px] rounded-full bg-gold-500 px-7 py-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-night-950"
            >
              Volver a Arcana
            </button>
          </div>
        </div>
      )}

      {/* PANTALLA DE TÍTULO SOBRE EL MUNDO 3D EN VIVO */}
      {!webglError && phase === "TITLE" && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-end pb-10 px-5 text-center sm:justify-center sm:pb-0">
          <div className="pointer-events-auto max-w-xl rounded-2xl border border-gold-500/45 bg-[#100a1c]/90 px-6 py-7 shadow-[0_30px_90px_rgba(0,0,0,0.85)] sm:px-10 sm:py-9">
            <svg
              viewBox="0 0 120 36"
              className="mx-auto h-8 w-auto text-gold-400"
              aria-hidden="true"
            >
              <path
                d="M10 18h34M76 18h34"
                stroke="currentColor"
                strokeWidth="1.2"
                opacity="0.65"
              />
              <path
                d="M60 4l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"
                fill="currentColor"
              />
            </svg>
            <p className="mt-2 font-display text-[11px] font-bold uppercase tracking-[0.34em] text-gold-400">
              Ritual Interactivo en 3D · Agua, Fuego, Tierra y Viento
            </p>
            <h2 className="mt-2 font-display text-2xl font-black tracking-[0.06em] text-ivory sm:text-4xl">
              EL SANTUARIO DE LOS CUATRO ELEMENTOS
            </h2>
            <p className="mx-auto mt-3 max-w-md text-base italic leading-relaxed text-parch sm:text-lg">
              Recorre el altar astral, reúne las esencias elementales para despertar tus{" "}
              <strong className="not-italic text-gold-300">3 cartas personalizadas</strong> y disipa las Sombras del Velo con tu Pulso Astral.
            </p>

            <button
              type="button"
              data-start="true"
              onClick={handleStartRitual}
              className="mt-6 min-h-[50px] w-full rounded-full bg-gold-500 px-8 py-3.5 font-display text-xs font-bold uppercase tracking-[0.24em] text-night-950 transition-transform hover:scale-[1.02] active:scale-[0.98] sm:w-auto"
            >
              Entrar al Santuario
            </button>

            <p className="mt-4 font-display text-[11px] uppercase tracking-[0.18em] text-plum-300">
              WASD / Joystick Mover · Espacio / Pulso Disipar Sombras · Tocar Carta Revelar
            </p>
          </div>
        </div>
      )}

      {/* MODAL DE PAUSA */}
      {phase === "PAUSED" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0713]/80 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-gold-500/50 bg-[#100a1c] p-6 text-center shadow-2xl">
            <p className="font-display text-[11px] uppercase tracking-[0.28em] text-gold-400">
              Tiempo detenido
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-ivory">
              Ritual en Pausa
            </h3>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setPhase("PLAYING")}
                className="min-h-[48px] w-full rounded-full bg-gold-500 font-display text-xs font-bold uppercase tracking-[0.2em] text-night-950"
              >
                Continuar ritual
              </button>
              <button
                type="button"
                onClick={handleStartRitual}
                className="min-h-[48px] w-full rounded-full border border-gold-500/60 font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-300 hover:bg-gold-500 hover:text-night-950"
              >
                Reiniciar con nuevas cartas
              </button>
              <button
                type="button"
                onClick={handleExitGame}
                className="min-h-[44px] w-full font-display text-[11px] uppercase tracking-[0.2em] text-plum-300 hover:text-ivory"
              >
                Volver a la página principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE GAME OVER */}
      {phase === "GAME_OVER" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0713]/85 p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-400/50 bg-[#100a1c] p-6 text-center shadow-2xl sm:p-8">
            <p className="font-display text-[11px] uppercase tracking-[0.28em] text-rose-400">
              El velo se cerró
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-ivory sm:text-3xl">
              Tu lucidez se dispersó
            </h3>
            <p className="mt-3 text-lg italic text-parch">
              Despertaste {hud.cardsAwakened} de 3 arcanos ({hud.harmonyScore} pts de armonía). Usa el Pulso Astral cuando las sombras enciendan su círculo carmesí.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={handleStartRitual}
                className="min-h-[48px] rounded-full bg-gold-500 px-7 py-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-night-950"
              >
                Intentar de nuevo
              </button>
              <button
                type="button"
                onClick={handleExitGame}
                className="min-h-[48px] rounded-full border border-gold-600/50 px-6 py-3 font-display text-xs uppercase tracking-[0.18em] text-plum-300 hover:text-ivory"
              >
                Salir al santuario
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PANTALLA DE VICTORIA: REVELACIÓN DE LAS 3 CARTAS + VOZ + GOOGLE SHEETS */}
      {phase === "VICTORY" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0b0713]/88 p-4">
          <div className="my-auto max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-gold-500/60 bg-[#100a1c] p-5 shadow-2xl sm:p-8">
            <div className="text-center">
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.3em] text-gold-400">
                Ritual Completado · {hud.harmonyScore} pts de Armonía
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-ivory sm:text-3xl">
                Tus Tres Arcanos Consagrados
              </h3>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-5">
              {ritualDrawn.map((d, i) => (
                <div key={i} className="flex flex-col items-center text-center">
                  <span className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-gold-400">
                    {POSITIONS[i]}
                  </span>
                  <div
                    className={`w-full max-w-[140px] ${
                      d.reversed ? "rotate-180" : ""
                    }`}
                  >
                    <CardFace card={d.card} className="w-full rounded-xl" />
                  </div>
                  <p className="mt-2 font-display text-xs font-bold text-gold-300 sm:text-sm">
                    {d.card.name}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-5 rounded-xl border border-gold-700/35 bg-night-950/75 p-4 text-base italic leading-relaxed text-ivory sm:text-lg">
              {ritualInterpretation}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  openVoiceOracle({
                    title: "Lectura Hablada del Ritual 3D",
                    drawnCards: ritualDrawn,
                    question:
                      "Interpreta con profundidad las tres cartas que acabo de despertar en el Santuario 3D",
                  })
                }
                className="min-h-[48px] rounded-full bg-gold-500 px-6 py-3 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 hover:brightness-110"
              >
                Escuchar al Oráculo en Vivo
              </button>

              {completedRitualReading && (
                <button
                  type="button"
                  onClick={() => requestExportReadingToSheet(completedRitualReading)}
                  className="min-h-[48px] rounded-full border border-gold-500/60 px-5 py-3 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 hover:bg-gold-500 hover:text-night-950"
                >
                  + Exportar a Google Sheets
                </button>
              )}

              <button
                type="button"
                onClick={handleStartRitual}
                className="min-h-[48px] rounded-full border border-gold-700/60 px-5 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-parch hover:border-gold-400 hover:text-gold-300"
              >
                ↺ Nuevo ritual 3D
              </button>

              <button
                type="button"
                onClick={handleExitGame}
                className="min-h-[44px] px-4 font-display text-[11px] uppercase tracking-[0.18em] text-plum-300 hover:text-ivory"
              >
                Volver a Arcana
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
