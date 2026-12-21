# Bitácora de Desliz

## H0 · Tubería
- **Qué se hizo:** proyecto Vite + React + TypeScript con una pantalla "Hola Desliz", publicado en GitHub Pages por una GitHub Action en cada `git push`.
- **Pieza nueva:** `.github/workflows/deploy.yml` es una receta que GitHub ejecuta en sus servidores: instala, compila (`npm run build` → carpeta `dist/`) y sube `dist/` a Pages. Tú no compilas nada en tu compu.
- **Lo que podrías cambiar tú:** el texto de `src/App.tsx` ("Hola Desliz"). Al guardarlo en GitHub (botón ✏️ en la web), la Action vuelve a publicar sola en ~1 min.

## H1 · Núcleo usable
- **Qué se hizo:** feed vertical a pantalla completa con los 5 botones, preguntas que bloquean el avance, lote 001 precargado, importar (pegar o archivo), exportar respaldo, y un evento guardado por cada acción. Funciona sin conexión y se instala desde Safari.
- **Pieza nueva:** `src/db.ts` define la base de datos (Dexie sobre IndexedDB, dentro del iPhone) y `src/motor.ts` mide el tiempo visible en cada carta (`dwell_ms`) y registra eventos. El service worker (lo genera `vite-plugin-pwa`) guarda la app en el teléfono para abrirla sin internet. La elección de carta es por ahora una rotación fija (`ROTACION` en `motor.ts`); en H2 la reemplaza `recommender.ts`.
- **Lo que podrías cambiar tú:** en `src/motor.ts`, la lista `ROTACION = ['eje','variado','eje','ingles','repaso']` decide cuántas veces sale cada carril. Pon `'eje'` 3 veces y el eje dominará el feed.

## Rama `serie-v1` (sin publicar; H2 en pausa)

**T1 · Preguntas que no bloquean**
- **Qué se hizo:** ajuste "Preguntas: Siempre / Solo clave / Nunca" (por defecto "Solo clave"). Las preguntas que no bloquean van plegadas: "Contéstala si quieres".
- **Pieza nueva:** `esClave()` y `bloquea()` en `src/motor.ts` deciden qué pregunta frena el feed; cada salida guarda `ignoro_pregunta`.
- **Lo que podrías cambiar tú:** en `esClave()`, quita `t === 'producir'` y "producir" dejará de bloquear.

**T2 · Formato serie**
- **Qué se hizo:** lotes con `series` y cartas con `serie`, `tipo_carta` y `abre`; barra "paso N/M", "Sigue: …", continuidad en orden, "Te saltaste el paso N · Volver", predicción antes de revelar y cartas "ayer".
- **Pieza nueva:** la `cola` en `motor.ts` (cartas que salen antes que la rotación) y `pasosDeSerie()` (orden de la serie). El esquema zod en `src/lote.ts` sigue aceptando el lote-001 igual que antes.
- **Lo que podrías cambiar tú:** `SALTO_RAPIDO_MS = 2000` en `src/db.ts` define qué cuenta como "saltarse" un paso.

**T3 · Eventos más ricos**
- **Qué se hizo:** los eventos guardan `serie`, `tipo_carta`, `paso`, `salto_rapido` e `ignoro_pregunta`.
- **Pieza nueva:** la **migración** `db.version(2)` en `src/db.ts`: al abrir, Dexie actualiza la base del iPhone sin perder nada, y `completarEventos()` rellena los campos en eventos viejos.
- **Lo que podrías cambiar tú:** nada sin migración. Si algún día cambias campos, se agrega `db.version(3)` con su `upgrade`.

**T4 · Mi patrón, resumen y restaurar**
- **Qué se hizo:** pantalla Mi patrón (minutos vs Reels, por carril y modo, hora × modo, brazos, series), campo "Reels hoy", "Copiar resumen para Claude" y "Restaurar desde respaldo".
- **Pieza nueva:** `src/patron.ts` calcula todo y arma el bloque `DESLIZ·RESUMEN v1`; `src/restaurar.ts` valida el respaldo con zod y reemplaza las 7 tablas en una transacción.
- **Lo que podrías cambiar tú:** `FRANJAS` en `patron.ts` define las franjas horarias de la tabla hora × modo.

**T5 · Diseño intercambiable**
- **Qué se hizo:** todo el estilo sale de variables (tokens) en `src/index.css`; temas Oscuro, Editorial y Terminal elegibles en Ajustes.
- **Pieza nueva:** los bloques `[data-tema='…']` en `index.css` y `src/tema.ts`, que pone `data-tema` en la página.
- **Lo que podrías cambiar tú:** en el bloque `editorial`, cambia `--acento: #9c3b1f` por otro color y verás todo el tema seguirlo.

**T6 · Fixture DEMO**
- **Qué se hizo:** `content/demo-serie.json` con 6 pasos sobre el termómetro digital y 2 cartas "ayer".
- **Pieza nueva:** un lote de prueba separado de los reales; se importa a mano desde Ajustes.
- **Lo que podrías cambiar tú:** escribe tu propia serie copiando su forma: `series` arriba y cartas con `serie`, `paso` y `tipo_carta`.

### Decisiones tomadas sin preguntar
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
- T5 · El tema actual se llama **"Oscuro"** y queda por defecto, sin cambios visibles (conserva emoji y colores por carril). En "Editorial" y "Terminal" los botones de acción son **solo texto** (sin emoji) y todos los carriles usan el acento único. Los avisos que decían "⇄ / 😴" ahora dicen "Otro carril / Me aburre" en todos los temas.
- T5 · Fuentes: solo fuentes del sistema (sin descargar nada: $0 y funciona sin conexión). Editorial usa Iowan Old Style, que trae el iPhone (en Windows cae a Palatino o Georgia). Terminal usa SF Mono / Menlo / Consolas. El tema se guarda en `meta` (entra al respaldo) y se copia en `localStorage` solo para pintar el color correcto desde el primer cuadro.
- T6 · `content/demo-serie.json` es un archivo aparte que **no se precarga**: solo entra si lo importas a mano. Todos sus ids empiezan con `demo-` y todos los títulos con "DEMO". Son 6 pasos (beat, predicción con opciones, desenlace, beat, predicción libre, producir) más 2 cartas `ayer`, que no cuentan como pasos.

## EXP-01 · Paso A — formato de ventana e importación (v4 §7.1, v4.1 §8.1)
- Qué se hizo: la app importa `.zip` de lote (o una ventana `.md` suelta) desde Ajustes → «Lotes de ventanas», valida con las reglas del validador Python (12 ventanas, 32 ítems, 0 inválidas, 4 avisos en `exp01-parte1`, igual que Python), limpia los SVG (sin scripts ni `on*`, ids con prefijo) y guarda labs/audio como assets. Una ventana inválida no tumba el lote; reimportar conserva el historial.
- Pieza nueva: migración Dexie **v3, solo aditiva** (tablas `ventanas, items, eventos, sesiones, assets, lotes, experimentos, avance, notas`; nada de lo viejo se toca). `src/ventana.ts` (parser+zod), `src/sanear.ts` (SVG), `src/lote4.ts` (importador y «Buscar lotes nuevos» → `lotes/indice.json`).
- Rod podría cambiar: los límites de palabras (aviso >110, error >200) están en `src/ventana.ts`; las cartas viejas y la demo siguen como «otro contenido». Definición propia: un SVG con script se **limpia y avisa** (el validador Python lo marca error).

## EXP-01 · Paso B — render de bloques y flujos (v4.1 §8.2)
- Qué se hizo: los 10 tipos de bloque funcionan (texto, diagrama por pasos, audio mp3/voz, predicción e ítem con confianza, ejemplo, problema con pistas/reloj/autocalificación, producir, inglés, lab). Opciones barajadas con «No lo sé» siempre al final; el orden mostrado y el índice original quedan en el evento.
- Pieza nueva: `src/Bloques.tsx` (un componente por tipo), `src/VentanaView.tsx` (columna de bloques, barra ♥ 🔖 🔊 💬 😴 con etiquetas de texto, pie con «Sigue», ¿Cómo se sintió? y Siguiente) y el check-in de energía de 1 toque (se hereda si la sesión anterior terminó hace <45 min).
- Rod podría cambiar: estilos en el final de `src/index.css` (clases `.bloque`, `.opcion`, `.v-barra`). Decisiones propias: un diagrama con `pasos=N` muestra p1 al inicio, así que son N−1 toques; «Ver solución» muestra la solución y la autocalificación sale tras «Ya lo intenté»; «terminada» = llegar al pie.

## EXP-01 · Paso C — medición y eventos (v4.1 §8.3)
- Qué se hizo: cada bloque se mide con IntersectionObserver (≥60 % visible, o ≥60 % de la pantalla si el bloque es más alto) solo con la pestaña visible y actividad en los últimos 90 s; pasado ese tiempo se pausa y se registra `pausa_inactividad`. Una fila `bloque_visto` por bloque y visita, actualizada en sitio (visible_ms, entradas, salto <300 ms, atípico >10× esperado).
- Pieza nueva: `src/medidor.ts` y `src/registro.ts` (sesión nueva tras 10 min, franja, energía, día del experimento, idx/min en sesión). Evento extra `ventana_vista` al cerrar cada visita (total_ms, completa, salto_rapido, pct_visto, terminada) y `ignorada` para predicciones/ítems que se vieron y no se contestaron.
- Rod podría cambiar: los umbrales (`SALTO_MS`, `ATIPICO_X`, `INACTIVIDAD_MS`) están arriba de `src/medidor.ts` y `src/registro.ts`. Los eventos del experimento van a la tabla nueva `eventos`; las cartas de siempre siguen en `events`.

## EXP-01 · Paso D — calendario y repasos FSRS (v4.1 §8.4, v4 §7.3)
- Qué se hizo: el feed del experimento sigue el orden repasos vencidos (máx. 3 por día) → ventana de la fase disponible más antigua → «Listo por hoy» con **Abrir ya** (`adelanto_fase`) y **Seguir con otro contenido**. El día 1 es la fecha local en que se muestra la primera ventana. Una ventana vista <50 % no programa repasos; si sí, el primer repaso cae 20 h después de cerrarla.
- Pieza nueva: `src/expmotor.ts` (calendario, avance, ts-fsrs con retención 0.90 sin fuzz: ✓→Good, casi→Hard, ✗/no sé→Again, lo fallado vuelve en 1 día y lo acertado en ~3), `src/Repaso.tsx`, `src/Experimento.tsx`.
- Rod podría cambiar: `MAX_REPASOS_DIA` y `PRIMER_REPASO_MS` en `src/expmotor.ts`. Definición propia: 😴 reencola la ventana una vez al final de su fase; la segunda vez queda «saltada».

## EXP-01 · Paso E — anfitrión de laboratorios (v4.1 §8.5)
- Qué se hizo: «Abrir laboratorio» abre una capa a pantalla completa con un iframe `sandbox="allow-scripts"` (sin allow-same-origin) sobre una URL `blob:`; manda la config por hash y por postMessage, y registra cada mensaje del lab (`listo`, `intento`, `pista`, `fin`) como evento `lab`.
- Pieza nueva: `src/LabHost.tsx`. Solo acepta mensajes del iframe que abrió (`event.source`) con `fuente: desliz-lab`. Si el lab no alcanza a mandar su `fin` al cerrar, lo registra la app con `motivo: salio` (u `origen: anfitrion`).
- Rod podría cambiar: nada; el lab (`labs/control-lab.html`) no se toca. Riesgo sin probar: WebKit/iPhone (aquí solo hay Chromium).

## EXP-01 · Paso F — exportar el experimento (v4.1 §8.6)
- Qué se hizo: Ajustes → «Exportar experimento (.json)» arma el archivo `desliz-exp/1` (ventanas, ítems, sesiones, todos los eventos, historial FSRS, diario) y lo entrega con la hoja de compartir o como descarga. Son dos toques a propósito (preparar y luego guardar) porque iOS exige que «compartir» salga directo de un toque. Además agregué `notas`, `avance` y `calendario`; no estorban al formato.
- Pieza nueva: `src/expexport.ts`. El respaldo completo y «Restaurar» ahora también cubren las tablas del experimento (los assets viajan en base64); un respaldo viejo, sin esas tablas, no borra el experimento.
- Rod podría cambiar: el nombre del archivo (`desliz-exp-EXP-01-<fecha>.json`) en `src/expexport.ts`. Los `ts` de eventos van en milisegundos (epoch); los de `fsrs` en ISO.

## EXP-01 · Paso G — Reporte «Hoy» y RESUMEN v2 (v4 §7.5)
- Qué se hizo: menú ⋯ → «Reporte de hoy» muestra solo tarjetas con datos (minutos, Reels anotados en Mi patrón, sesiones, ventanas, racha, dónde más tiempo, dónde te atoraste). «Copiar resumen para Claude» copia el formato DESLIZ·RESUMEN v2 (≈20 líneas) sin mostrarlo.
- Regla propia (v4.1 §3 gana sobre v4): mientras no termine el examen (fase EX completa) el reporte no muestra aciertos ni porcentajes; el resumen sí los lleva porque es para Claude. En el resumen un porcentaje con menos de 3 datos sale como «-».
- Pieza nueva: `src/resumen.ts` (métricas y `diario`, una fila por día que se actualiza al cerrar cada ventana) y `src/Reporte.tsx`. No hice la aparición automática del Hoy a las 21:00 ni los reportes Semana/Mes/Año (van a `docs/IDEAS.md`).

## Rediseño de navegación y medición · Pasos B y A (rama `nav-medicion`)
- Qué se hizo: la medición ya no depende de cómo uses la app. Cada bloque suma todas sus visitas; cada visita es lectura, hojeo (< 25 % del tiempo esperado) o ausencia (> 90 s quieto o app en segundo plano). El estado de cada ventana (sin ver / hojeada / estudiada / terminada) se recalcula desde los eventos; ver el pie ya no la marca terminada, y FSRS solo programa sus ítems cuando queda «estudiada». Navegación libre: ← → y deslizar, índice ☰ con el estado de cada ventana, y al reabrir vuelves a la misma ventana, al mismo punto y con tus respuestas puestas. Mi patrón, Ajustes y el reporte ya no reinician nada.
- Pieza nueva: `src/estado.ts` (reglas de estado, agregados por bloque, mediana con IQR) y `metricasDe` en `src/resumen.ts` (minutos de lectura, mediana de palabras/min, aciertos por franja, minuto de caída, tasa de hojeo; todas con su n). Cuenta la primera respuesta; «Contestar de nuevo» guarda la nueva con `repetida: true`. «No lo sé» ya no pide confianza.
- Rod podría cambiar: los umbrales `HOJEO_FRAC = 0.25` y `ESTUDIADA_FRAC = 0.7` al inicio de `src/estado.ts`.

## Rediseño · Pasos C y D — Reparación con vista previa y calendario corrido
- Qué se hizo: Ajustes → «Reparar datos del experimento» → «Ver vista previa» recalcula c00–c11 con las reglas nuevas y muestra cada cambio y 10 comprobaciones (lo que esperas ver). «Aplicar» solo se habilita si todas salen ✓; si una sale ✗ no se aplica nada. Nada se borra: los ítems de c02–c05 se desprograman guardando su FSRS en `fsrs_descartado`, los «No lo sé» quedan sin confianza con `corregido`, y los eventos sin experimento reciben EXP-01 y su día. La primera ventana que abras después recorre todo el calendario (F2, F3, F4, EX, RT3, RT7 juntos) a ese día y deja un evento `desviacion`.
- Pieza nueva: `src/reparar.ts` (vista previa = `calcularReparacion`, aplicación = `aplicarReparacion`, en una sola transacción) y `aplicarReanudacion` en `src/expmotor.ts`. Salvaguarda extra: un repaso FSRS solo se ofrece si su ventana está «estudiada» con las reglas nuevas, así que antes de reparar no aparecen repasos de c02–c05.
- Rod podría cambiar: el texto del motivo de la desviación (`MOTIVO_REANUDACION`, arriba de `src/reparar.ts`); queda guardado en el export.

## Rediseño · Prueba final con un export simulado
- Qué se hizo: simulé a Rod leyendo c00, cerrando la app a media c01, regresando 25 min después (misma ventana, mismo scroll, predicción puesta), saltando por el índice a c08 (día 2, queda «adelantada»), volviendo a c02, recontestando su predicción (queda `repetida: true`, cuenta la primera) y deslizando a c03. Resultado: c00, c01, c02 terminadas; c03 y c08 hojeadas; FSRS solo programó c01 y c02.
- Pieza nueva: ajustes chicos que salieron en la prueba: una visita sin tiempo (la app se cierra en ese instante) ya no cuenta como hojeo; el índice se cierra hasta que la nueva ventana está puesta; los eventos sin ventana (navegar, adelanto) ya no heredan la ventana activa.
- Rod podría cambiar: nada aquí; si el índice te estorba, el botón ☰ del encabezado es lo único que lo abre.
