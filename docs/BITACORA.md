# Bitácora de Desliz

## H0 · Tubería
- **Qué se hizo:** proyecto Vite + React + TypeScript con una pantalla "Hola Desliz", publicado en GitHub Pages por una GitHub Action en cada `git push`.
- **Pieza nueva:** `.github/workflows/deploy.yml` es una receta que GitHub ejecuta en sus servidores: instala, compila (`npm run build` → carpeta `dist/`) y sube `dist/` a Pages. Tú no compilas nada en tu compu.
- **Lo que podrías cambiar tú:** el texto de `src/App.tsx` ("Hola Desliz"). Al guardarlo en GitHub (botón ✏️ en la web), la Action vuelve a publicar sola en ~1 min.

## H1 · Núcleo usable
- **Qué se hizo:** feed vertical a pantalla completa con los 5 botones, preguntas que bloquean el avance, lote 001 precargado, importar (pegar o archivo), exportar respaldo, y un evento guardado por cada acción. Funciona sin conexión y se instala desde Safari.
- **Pieza nueva:** `src/db.ts` define la base de datos (Dexie sobre IndexedDB, dentro del iPhone) y `src/motor.ts` mide el tiempo visible en cada carta (`dwell_ms`) y registra eventos. El service worker (lo genera `vite-plugin-pwa`) guarda la app en el teléfono para abrirla sin internet. La elección de carta es por ahora una rotación fija (`ROTACION` en `motor.ts`); en H2 la reemplaza `recommender.ts`.
- **Lo que podrías cambiar tú:** en `src/motor.ts`, la lista `ROTACION = ['eje','variado','eje','ingles','repaso']` decide cuántas veces sale cada carril. Pon `'eje'` 3 veces y el eje dominará el feed.

## Rama `serie-v1` · decisiones tomadas sin preguntar
- T1 · En modo **"Nunca"** las preguntas no desaparecen: quedan plegadas y opcionales, igual que las no clave en "Solo clave" (lo más conservador: no se pierde contenido).
- T1 · `ignoro_pregunta` se guarda en cada salida (⇄, 😴, siguiente) de una carta con pregunta: `true` si no la contestaste, `false` si sí, `null` si la carta no tenía pregunta. Las acciones internas (➕, 🔖, 🔊) llevan `null`.
