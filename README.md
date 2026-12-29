# Arcana · Oráculo Interactivo de Tarot

Aplicación web interactiva de Tarot en español con la baraja completa de **78 cartas** en **86 láminas `.webp`** optimizadas (22 Arcanos Mayores / 25 láminas, **Agua** — Copas, 18 láminas, **Fuego** — Bastos, 14 láminas, **Tierra** — Oros, 15 láminas y **Viento** — Espadas, 14 láminas), **Ritual Diario** astrológico y lunar, **Sala de Lectura** con 5 tiradas y síntesis interpretativa, **Taller de Láminas** con generación/edición de arte con Gemini, **Diario Lunar** con sincronización en **Google Drive** y **Google Sheets**, **Cámara de Voz del Oráculo** en tiempo real (WebSocket + Gemini Live), **Santuario 3D** interactivo (WebGL / Three.js) y pasarela de reservas y acceso mediante **SumUp**.

## Requisitos de entorno

- Node.js 24+ (para ejecutar `node server.ts` directamente en producción) o `tsx` en desarrollo.
- Variable opcional `GEMINI_API_KEY` en el entorno del servidor (ver `.env.example`). Sin ella, los endpoints de lectura, horizonte diario y turnos escritos siguen funcionando con respaldos deterministas locales; la generación de imágenes y la voz en vivo sí requieren la clave.
- Variable opcional `SUMUP_WEBHOOK_SECRET` en el entorno del servidor. Al definirla, `/api/bookings/confirm` y `/api/pass/activate` exigen verificación y queda activo el webhook firmado `POST /api/webhooks/sumup` (`x-sumup-signature` HMAC-SHA256 o `x-arcana-webhook-secret`). Sin ella, el flujo de enlace directo de SumUp sigue operativo y la duración del Pase queda fijada a 30 días en el servidor.

## Comandos principales

- `npm install` — Instala dependencias y sincroniza `package-lock.json`.
- `npm run dev` — Inicia el servidor Express + Vite en `http://localhost:3000`.
- `npm run build` — Genera la compilación optimizada de producción en `dist/`.
- `npm start` — Ejecuta el servidor en modo producción (`NODE_ENV=production node server.ts`).
- `npm run lint` / `npm run typecheck` — Verifica tipos con TypeScript (`tsc --noEmit`).
- `npm test` — Ejecuta la batería completa de pruebas unitarias (12 archivos, 51 pruebas).
