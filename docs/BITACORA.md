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
- T2 · En cartas de serie, `arco` es opcional (toma el id de la serie), pero `carril` sigue siendo obligatorio: así la rotación sabe dónde ponerlas y el lote-001 importa igual que antes.
- T2 · "Saltarse un paso" = salir con deslizar en **menos de 2 s**. "Volver" no registra salida de la carta que dejas (no la leíste); vuelve a salir justo después del paso recuperado, con su tiempo en 0.
- T2 · Las cartas `producir` y `prediccion` cuentan como **clave** (bloquean en "Solo clave"). Una `producir` sin pregunta usa: "Explícalo con tus palabras…". En modo "Nunca", una `prediccion` ofrece "Ver el desenlace sin predecir".
- T2 · Cartas `ayer`: se revisan una vez al día al abrir la app (o al empezar sesión nueva). Se toma la serie que avanzaste más tarde ayer y hasta 2 cartas `ayer` no vistas con `paso` ≤ el paso más alto que alcanzaste. Luego vuelve la carta que tenías abierta (su tiempo se reinicia). ⇄/😴 en una carta `ayer` descarta las demás `ayer` pendientes. Las `ayer` nunca salen por rotación.
- T3 · Migración Dexie **v1 → v2**, probada con una base real creada por la versión de `main`: no borra ni cambia nada existente, solo agrega campos. En eventos viejos los campos se calculan: `paso` desde la carta; `salto_rapido` = salida con `dwell_ms` < 2000 (y `null` en acciones que no salen de la carta); `ignoro_pregunta` = salió sin un `responder` previo de esa carta en esa sesión; `serie`/`tipo_carta` = `null` (el lote-001 no tiene series).
- T4 · Periodo del resumen: desde el **día** del último "Copiar resumen" (inclusive) hasta hoy; la primera vez, todo. `min` = suma del tiempo visible en cartas de las que saliste. `BRAZOS` sale "(sin datos…)" porque H2 está en pausa y la tabla `arms` está vacía (no la llené: sería tocar el recomendador).
- T4 · Agregué al resumen un bloque `SERIES` (después de `ARCO`), con una línea por serie: vistos/total, saltados (última salida <2 s y sin completar) y predicciones acertadas/cerradas (+ libres de texto). `ABIERTAS` incluye respuestas abiertas, predicciones libres y `producir`, recortadas a 160 caracteres, para no pasar de 40 líneas.
- T4 · Restaurar: valida con zod **antes** de pedir confirmación. Al confirmar, primero guarda `desliz-antes-de-restaurar-<fecha>.json`; **si cancelas ese guardado, no restaura**. Luego reemplaza las 7 tablas (meta incluida) en una sola transacción y recarga la app. Un respaldo viejo (v1) recibe los campos v2 al restaurarse. Si pegas un respaldo en "Importar lote", te dice que uses Restaurar.
- T4 · Navegación: ⋯ abre un menú con "Mi patrón" y "Ajustes". El botón de exportar ahora dice "Exportar todo (JSON)". No agregué el aviso de "Respalda tus datos" (SPEC §10) porque no estaba en las tareas de esta noche.
