# Arcana · Oráculo Interactivo de Tarot

Aplicación web interactiva de Tarot en español con la baraja de autor **«Aguas y Raíces»** (38 cartas integradas en 43 láminas `.webp` optimizadas: Arcanos Mayores, **Aguas** y **Raíces**), **Ritual Diario** astrológico y lunar, **Sala de Lectura** con 5 tiradas tradicionales y síntesis interpretativa, **Diario Lunar** con sincronización en **Google Drive** y **Google Sheets**, **Cámara de Voz del Oráculo** en tiempo real, **Santuario 3D** interactivo (WebGL / Three.js) y pasarela de reservas y acceso mediante **SumUp**.

## Comandos principales

- `npm run dev` — Inicia el servidor Express + Vite en `http://localhost:3000`.
- `npm run build` — Genera la compilación optimizada de producción en `dist/`.
- `npm start` — Ejecuta el servidor en modo producción (`node server.ts`).
- `npm run lint` — Verifica tipos con TypeScript (`tsc --noEmit`).
- `npx --yes tsx --test src/data/customCards.test.ts src/lib/dailyHorizon.test.ts src/lib/voiceTranscriptHistory.test.ts src/lib/spreadReading.test.ts src/lib/accessQuota.test.ts` — Ejecuta la batería de pruebas unitarias.
