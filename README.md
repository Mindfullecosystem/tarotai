# Arcana · Oráculo Interactivo de Tarot

Aplicación web interactiva de Tarot en español con la baraja completa de **78 cartas** en **86 láminas `.webp`** optimizadas (22 Arcanos Mayores / 25 láminas, **Agua** — Copas, 18 láminas, **Fuego** — Bastos, 14 láminas, **Tierra** — Oros, 15 láminas y **Viento** — Espadas, 14 láminas), **Ritual Diario** astrológico y lunar, **Sala de Lectura** con 5 tiradas y síntesis interpretativa, **Taller de Láminas** con generación/edición de arte con Gemini, **Diario Lunar** con sincronización en **Google Drive** y **Google Sheets**, **Cámara de Voz del Oráculo** en tiempo real (WebSocket + Gemini Live), **Santuario 3D** interactivo (WebGL / Three.js) y pasarela de reservas y acceso mediante **SumUp**.

## Requisitos de entorno

- Node.js 24+ (para ejecutar `node server.ts` directamente en producción) o `tsx` en desarrollo.
- Variable opcional `GEMINI_API_KEY` en el entorno del servidor (ver `.env.example`). Sin ella, los endpoints de lectura, horizonte diario y turnos escritos siguen funcionando con respaldos deterministas locales; la generación de imágenes y la voz en vivo sí requieren la clave.

## Comandos principales

- `npm install` — Instala dependencias y sincroniza `package-lock.json`.
- `npm run dev` — Inicia el servidor Express + Vite en `http://localhost:3000`.
- `npm run build` — Genera la compilación optimizada de producción en `dist/`.
- `npm start` — Ejecuta el servidor en modo producción (`NODE_ENV=production node server.ts`).
- `npm run lint` / `npm run typecheck` — Verifica tipos con TypeScript (`tsc --noEmit`).
- `npx tsx --test src/data/*.test.ts src/lib/*.test.ts` — Ejecuta la batería completa de pruebas unitarias (12 archivos, 51 pruebas).
