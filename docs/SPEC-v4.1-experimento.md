# Desliz — SPEC v4.1: modo experimento

> **Para Claude Code:** este documento se suma a `docs/SPEC-v4-motor.md`; no lo reemplaza. Si algo choca con v4, gana este. Impleméntalo junto con los pasos 1, 2, 3 y 5 de v4 §7, o después si ya los hiciste. El lote real que debe funcionar es `content/exp01-parte1/` y su protocolo es `content/exp01-parte1/evaluacion.md`: léelo antes de empezar, porque esta app existe para cumplir su §6 y su §7. Reglas de trabajo: las de `CLAUDE.md`.

## 0. Para qué

La app tiene que **correr el experimento EXP-01 y registrar todo lo que pide su protocolo**, y luego **exportarlo** para que Claude lo analice en el chat de Rod. La app **no** hace la estadística: solo mide bien, guarda todo y lo exporta completo.

## 1. Importar lotes .zip

- Acepta un `.zip` con `lote.yml`, `evaluacion.md`, `ventanas/*.md`, `labs/*.html` y `audio/*.mp3`.
- Guarda los archivos binarios en una tabla Dexie `assets` (`ruta`, `blob`, `mime`) y sírvelos con URLs `blob:`.
- Valida con zod. Las reglas están en `tools/validar_lote.py` (viene en el kit; pórtalas a TypeScript). Una ventana inválida se reporta y se omite; las demás se importan.
- Los lotes con el mismo `experimento.id` **se fusionan**: la parte 2 de EXP-01 agregará ventanas y fases. Reimportar una ventana con el mismo `id` actualiza su contenido y conserva su historial.
- Las fases de `pendientes` se muestran como «Llega pronto».
- **Lotes publicados con la app:** Rod no tiene que pasar archivos al iPhone. Cada lote vive también en `public/lotes/<lote>.zip` y en `public/lotes/indice.json` (`[{"lote": "exp01-parte1", "archivo": "exp01-parte1.zip", "creado": "2026-12-17"}]`). En Ajustes, **Buscar lotes nuevos** lee el índice (misma origen, sin red externa) y ofrece importar los que falten. El contenido no lleva datos personales, así que puede ser público.

## 2. Formato 4.1 (lo nuevo sobre v4 §1)

**Front matter:** `fase`, `tipo` (`leccion | practica | test | lab`), `momento` (`pre | post | retest`, solo en tests), `cond` (mapa de condiciones del experimento) y `sigue` (texto que se muestra al final como «Sigue: …»).

**Ítems de repaso** (`evaluacion.recall`): agregan `fuente` (id del bloque que lo enseñó), `nivel` (`recordar | aplicar | deducir`) y `clases` (una por opción: `correcta | par_cruzado | concepto | signo | unidad | no_se`). Con `tipo: abierta` traen `respuesta` y `criterios`: se muestra la respuesta y Rod se califica ✓ / casi / ✗.

**Cabecera de bloque:** `{#id cond="k:v,k:v" reloj=90 pasos=4}`. Todo es opcional salvo `#id`.

**Bloques** (los de cuerpo YAML están marcados con *):

| Bloque | Cómo se muestra y qué se registra |
| --- | --- |
| `texto` | Markdown: negritas, cursivas, listas (también numeradas), citas, `código`. |
| `diagrama` | SVG en línea dentro de `<div class="dg">`. **Sanitiza:** elimina `script`, `foreignObject`, `image`, `iframe`, `a`, `style`, `use`, todo atributo `on*` y todo `href`; solo se permite `url(#id)`. **Prefija** cada `id` y cada `url(#…)` con `<ventana>-<bloque>-`, porque varios diagramas usan los mismos ids. CSS: `.dg svg{width:100%;height:auto}` `.dg .ac{stroke:var(--acento)}` `.dg .acf{fill:var(--acento)}` `.dg .t{opacity:.55}`. Con `pasos=N`: oculta `g#p2…pN`; cada toque revela el siguiente y se registra con su tiempo. |
| `audio`* | `{src?, transcripcion}`. Si `src` existe en `assets`, reproductor con play/pausa, progreso y velocidad 1×/1.25×/1.5×. Si no, `speechSynthesis` con la transcripción (voz es-MX) y registra `audio_fuente: tts`. Transcripción plegada. |
| `prediccion`* | `{momento, concepto, nivel, pregunta, opciones, correcta, clases, explica}`. Flujo: pregunta → Rod elige → fila de confianza **Adiviné · Creo · Seguro** (se puede omitir) → revela la correcta y `explica`. No bloquea: si la pasa sin responder, se registra `ignorada`. |
| `item`* | Pregunta de prueba. Igual que `prediccion`, pero con `retro: no` **no** revela nada. «No lo sé» (clase `no_se`) siempre al final y sin barajar. |
| `ejemplo`* | `{enunciado, pasos[]}`. Pasos plegados; se abren en orden con un toque. Registra cuáles y cuándo. |
| `problema`* | `{concepto, nivel, enunciado, pistas[], solucion, autocalificar}`. Botones: **Pista (n/m)** en orden; **Ya lo intenté** → autocalificación (`tres` = ✓ / casi / ✗; `{escala: N}` = chips 0…N); **Ver solución** siempre disponible, pero si se toca antes de «Ya lo intenté» registra `solucion_sin_intento: true`; **Lo hago luego** lo marca pendiente. Con `reloj=N`, la cuenta regresiva empieza cuando el bloque está ≥ 60 % visible; al llegar a 0 dice «Se acabó el tiempo», no bloquea y registra `tiempo_agotado`. |
| `producir`* | `{concepto, consigna, criterios[]}`. Caja de texto (el dictado del teclado de iOS funciona ahí). **Guardar** registra el texto; **Saltar** registra `producir_saltado`. Los criterios **no** se muestran: los usa Claude al analizar. |
| `ingles`* | `{concepto, modo, enunciado, opciones?, correcta?, clases?, modelo?, explica}`. `elegir`: como una predicción con retroalimentación. `escribir`: caja de texto, luego muestra `modelo` y pide ✓ / casi / ✗. |
| `lab`* | `{src, escenario, reloj, pistas}`. Ver §6. |

**Fin de ventana:** después del último bloque, muestra `sigue` y una fila opcional **«¿Cómo se sintió?» Fácil · Justo · Difícil** (un toque, se puede omitir), junto a ♥ y 😴. Registra `autoeval`.

**Opciones barajadas:** cada vez que se muestra una pregunta, baraja las opciones (salvo `no_se`) y registra el orden mostrado, el índice original elegido y su clase.

## 3. Calendario del experimento

- `experimento.inicio: primer_uso` → el día 1 es la fecha local del primer uso después de importar. `dia_exp` = días de calendario transcurridos + 1.
- Una fase está disponible si `fase.dia ≤ dia_exp`.
- **Orden del feed durante el experimento:**
  1. Repasos vencidos (FSRS), máximo 3 al abrir.
  2. Fases de repaso del día (RT3, RT7), si aplican.
  3. La siguiente ventana de la fase disponible más antigua sin terminar, **en el orden del lote**.
  4. Al terminar lo del día: tarjeta «Listo por hoy. Mañana: ‹título›» con **Abrir ya** (registra `adelanto_fase`) y **Seguir con otro contenido** (eventos con `experimento: null`, fuera del análisis).
- 😴 en una ventana del experimento salta a la siguiente y lo registra; la ventana no desaparece. Una ventana vista < 50 % no programa repasos.
- Durante el experimento, el recomendador de v4 §3 **no** reordena las ventanas del experimento: solo ordena repasos y contenido externo.
- **No muestres aciertos por modalidad ni porcentajes de la prueba** hasta que termine el examen (día 5): verlos contamina el experimento. Minutos y racha sí se pueden mostrar.

## 4. Medición (protocolo §7, aplicado al registrar)

- **Tiempo por bloque:** `IntersectionObserver` con umbral 0.6. Solo cuenta si `document.visibilityState === 'visible'` **y** hubo `touchstart`, `scroll` o `keydown` en los últimos 90 s. Si no, pausa y registra `pausa_inactividad`. Este es el sustituto barato de la cámara: detecta cuando dejaste el teléfono.
- Por cada visita a un bloque: `visible_ms`, `entradas` (relecturas = entradas > 1), `palabras` (calculadas al importar), `salto` (< 300 ms) y `atipico` (> 10 × lo esperado; esperado = palabras ÷ 3 s para texto, o `tiempo_esperado_seg` ÷ número de bloques para los demás).
- **Sesión nueva** tras 10 min sin interacción. Cada evento lleva `min_en_sesion` e `idx_en_sesion`.
- **Contexto en cada evento:** `franja` (6–12, 12–18, 18–24, 0–6), `energia` (del check-in), `dia_exp`, `experimento`.
- Registra 🔊 por bloque, y `volver` cuando Rod regresa a una ventana anterior.

## 5. Eventos (Dexie, con migración; no borres nada)

Campos que se agregan a `eventos`: `experimento`, `dia_exp`, `fase`, `ventana`, `bloque`, `tipo_bloque`, `cond` (json), `accion`, `valor` (json), `confianza` (`adivine | creo | seguro | null`), `clase_error`, `ms_respuesta`, `visible_ms`, `entradas`, `palabras`, `min_en_sesion`, `idx_en_sesion`, `franja`, `energia`, `ts`.

Vocabulario de `accion`: `bloque_visto`, `paso_diagrama`, `prediccion`, `item`, `recall`, `ejemplo_paso`, `pista`, `intento_marcado`, `autocalif`, `solucion_vista`, `pendiente`, `producir`, `producir_saltado`, `ingles`, `audio`, `lab`, `autoeval`, `aburre`, `like`, `favorito`, `nota`, `escuchar`, `volver`, `adelanto_fase`, `pausa_inactividad`, `tiempo_agotado`.

## 6. Anfitrión de laboratorios

- El bloque `lab` muestra **Abrir laboratorio**. Abre una capa a pantalla completa con botón de cerrar y un `<iframe sandbox="allow-scripts">` (sin `allow-same-origin`) cuyo `src` es la URL `blob:` del HTML + `#escenario=…&reloj=…&pistas=0|1`.
- Al cargar, envía también `{fuente: 'desliz-app', tipo: 'config', escenario, reloj, pistas}` por `postMessage`.
- Escucha `message` solo si `event.source === iframe.contentWindow` y `data.fuente === 'desliz-lab'`. Registra cada mensaje como evento `lab` con el contenido completo. Tipos: `listo`, `intento` (`n`, `dt_ms`, `params {kp, ki, kd, aw}`, `metricas`, `cumple_todo`, `despues_de_cumplir`, `pistas_vistas`), `pista`, `fin` (`motivo: cumplio | reloj | salio`).
- El laboratorio (`labs/control-lab.html`) ya está hecho y probado; **no lo modifiques**. Si necesitas cambios, anótalos en `docs/IDEAS.md`.

## 7. Exportar el experimento

Botón **Exportar experimento (.json)**, que usa la hoja de compartir de iOS (`navigator.share` con archivo) o descarga. Ningún dato sale del teléfono si Rod no lo comparte.

```json
{
  "formato": "desliz-exp/1",
  "experimento": "EXP-01",
  "exportado": "2026-12-22T21:10:00-06:00",
  "dispositivo": {"ua": "…", "standalone": true},
  "ventanas": [{"id": "c01", "fase": "F1", "tipo": "leccion", "cond": {"mod": "D"}, "dificultad": 1, "conceptos": ["…"],
                "bloques": [{"id": "b2", "tipo": "diagrama", "cond": {"mod": "D"}, "palabras": 0, "esperado_s": 40}]}],
  "items": [{"id": "c01r1", "ventana": "c01", "concepto": "…", "fuente": "b2", "nivel": "recordar", "clases": ["…"]}],
  "sesiones": [], "eventos": [],
  "fsrs": [{"item": "c01r1", "historial": [{"ts": "…", "ok": true, "confianza": "creo", "ms": 4200}]}],
  "diario": []
}
```

## 8. Orden de construcción

1. Importar .zip, `assets`, validación y fusión de lotes.
2. Render de los bloques nuevos con sus flujos (§2), incluido el sanitizador con prefijo de ids.
3. Medición (§4) y eventos (§5).
4. Calendario (§3).
5. Anfitrión de laboratorios (§6).
6. Exportar (§7).
7. Opcional: pantalla **Experimento** (avance por fase, conteos, resultado de la prueba previa) y **Acordeón** (cada ítem fallado con su respuesta en una línea). Con n < 8, cualquier número dice «insuficiente».

Innegociables: 1 a 6. Con eso Rod puede empezar el experimento.

## 9. Pruebas de aceptación

- [ ] Importar `exp01-parte1.zip` → 12 ventanas, 32 ítems, 0 inválidas, y un aviso por la falta de `audio/c04-acople.mp3`.
- [ ] Un diagrama con `<script>` o `onload` se limpia; dos diagramas con `id="f"` no chocan.
- [ ] En c01, el diagrama b2 revela sus 6 pasos, uno por toque, y registra cada uno.
- [ ] En c00 las preguntas no muestran la respuesta, y «No lo sé» siempre va al final.
- [ ] Predicción: responder → confianza → revelar. Pasarla sin responder registra `ignorada`.
- [ ] «Ver solución» antes de «Ya lo intenté» registra `solucion_sin_intento`.
- [ ] En c05, b2 muestra una cuenta regresiva de 90 s al hacerse visible.
- [ ] En c11, dos simulaciones generan dos eventos `lab` con parámetros y métricas; cerrar sin cumplir registra `fin` con `salio`.
- [ ] Con el teléfono quieto 2 min sobre un bloque, el tiempo deja de contar a los 90 s.
- [ ] Al adelantar la fecha un día, se abre F2; «Abrir ya» registra `adelanto_fase`.
- [ ] Una ventana vista < 50 % no programa repasos.
- [ ] El JSON exportado cumple el formato de §7 e incluye todos los eventos.
