# Desliz — SPEC v4: el motor que mide

> **Para Claude Code:** este documento reemplaza a SPEC §5–§9 y a los prompts v3.2 y v3.3. Desde ahora, **el contenido lo produce Claude en el chat de Rod**. La app no genera, no decide temas a mano y no tiene contenido "de relleno": **reproduce ventanas, mide todo y lo convierte en reportes.** Reutiliza lo ya hecho (Dexie, eventos, importar/exportar, despliegue, botones). Reglas de `CLAUDE.md` vigentes.

---

## 0. División del trabajo

| Quién | Hace |
|---|---|
| **Claude (chat)** | Escribe las **ventanas** (unidades de contenido) y su **contrato de evaluación**, usando el perfil de aprendizaje de Rod y el resumen denso que exporta la app. |
| **App (Claude Code)** | Importa lotes, muestra ventanas en un feed, **mide cada bloque**, programa los repasos, recomienda el orden y genera **reportes tipo "Wrapped"** diarios, semanales, mensuales y anuales. |
| **Rod** | Usa la app, y cada 2–3 días copia el resumen y lo pega en el chat. |

## 1. Qué es una ventana

Una ventana es **un archivo `.md`** que equivale a un "video" del feed: de 2 a 6 minutos, una sola idea que construye sobre la anterior. Lleva arriba su **contrato de evaluación** (front matter YAML) y abajo sus **bloques**.

Un **lote** es una carpeta:

```
lote-002/
  lote.yml            # cursos, orden, metas
  evaluacion.md       # criterios generales del lote, para humanos y para Claude
  ventanas/
    cohete-01.md
    cohete-02.md
    ...
  audio/              # MP3 opcionales que referencian las ventanas
```

La app importa la carpeta como `.zip` o pega varios `.md`.

### 1.1 Front matter (el contrato)

```yaml
---
id: cohete-03
curso: cohete
orden: 3
titulo: "Por qué un cohete no necesita aire para empujarse"
area: fisica            # fisica | matematicas | electronica | programacion | filosofia | economia | antropologia | ingles | ...
conceptos: [tercera-ley, impulso]
prerequisitos: [cohete-02]
dificultad: 3           # 1–5
tiempo_esperado_seg: 240
objetivo: "Explicar con un diagrama de fuerzas por qué el cohete acelera en el vacío."
evaluacion:
  recall:               # entran al calendario de repaso (FSRS)
    - {id: r1, concepto: tercera-ley, pregunta: "...", respuesta: "...", tipo: abierta}
    - {id: r2, concepto: impulso, pregunta: "...", opciones: ["...","...","..."], correcta: 1}
  umbral_dominio: 0.8   # tasa de acierto para dar el concepto por dominado
  señales_clave: [b3, b5]   # bloques cuya lectura importa más; si se saltan, se marca
---
```

### 1.2 Bloques

Cada bloque es una directiva `:::tipo {#id atributos}` … `:::`.

| tipo | Qué muestra | Qué mide |
|---|---|---|
| `texto` | Markdown corto (≤ 120 palabras) | tiempo visible, relecturas, velocidad (palabras/s) |
| `diagrama` | SVG; con `pasos=N`, revela un grupo `<g id="p1">…` por toque | toques, tiempo por paso |
| `audio` | `src`, transcripción plegada | % escuchado, pausas, velocidad elegida, abandono |
| `prediccion` | pregunta → respuesta de Rod → revela | acierto, tiempo para responder |
| `ejemplo` | ejemplo resuelto en pasos plegables | pasos abiertos, tiempo |
| `problema` | enunciado; "Lo resolví en papel" ✓ / casi / ✗ o "Lo hago luego" | autoevaluación, pendientes |
| `producir` | "Explícalo con tus palabras" (texto o nota de voz del teclado) | longitud, tiempo; el texto va al resumen |
| `ingles` | ejercicio de inglés: escribir, completar o elegir | acierto, error textual |

Ejemplo:

```
:::texto {#b1}
Imagina que estás en una patineta y lanzas un balón pesado hacia atrás...
:::

:::diagrama {#b2 pasos=3}
<svg viewBox="0 0 300 200">…<g id="p1">…</g><g id="p2">…</g><g id="p3">…</g></svg>
:::

:::prediccion {#b3}
pregunta: "En el vacío, sin aire que empujar, ¿el cohete acelera?"
opciones: ["Sí", "No", "Solo con alas"]
correcta: 0
explica: "Empuja a sus propios gases, no al aire."
:::
```

**Seguridad:** sanitizar SVG y Markdown (sin `<script>`, sin `on*=`, sin `href` externos). Validar el front matter con zod. Si una ventana es inválida, se reporta y se omite.

## 2. Qué se mide (capas)

La regla: **el tiempo no es aprendizaje.** Las capas 1 y 4 son *proxies*; solo la 2 y la 3 miden aprender. Los reportes muestran las cinco, pero el recomendador da más peso a la 2 y la 3.

1. **Atención** — por bloque, con `IntersectionObserver` (≥ 60% visible) y solo con la pestaña visible:
   - `visible_ms`, `entradas` (relecturas = entradas > 1), `palabras_por_seg`.
   - Por ventana: `total_ms`, `completa` (todos los bloques de `señales_clave` vistos ≥ 50% de su tiempo esperado), `salto_rapido` (< 3 s).
   - **Bloque de atasco** = el de mayor `visible_ms` normalizado por palabras con respecto a tu velocidad promedio.
2. **Comprensión** — predicciones, `recall`, problemas y `producir`, con su tiempo.
3. **Retención** — cada ítem `recall` se agenda con **FSRS** (`ts-fsrs`, retención objetivo 0.90). Aparece como repaso al abrir la app (máx. 3) y en los puntos de control. Se guarda la curva por concepto.
4. **Preferencia** — ♥, 🔖, 😴, 💬 (duda o nota ligada a un bloque).
5. **Contexto** — hora, día, energía (check-in de 1 toque, opcional), duración de sesión, minutos de Reels anotados.

### 2.1 Métricas derivadas (se recalculan al cerrar cada sesión)

- **Dominio por concepto** = acierto ponderado por recencia (decaimiento con vida media de 14 días). Estados: nuevo → visto → practicado → dominado (≥ `umbral_dominio` en 2 días distintos).
- **Dificultad real** de una ventana = (tiempo real ÷ esperado) × (1 + tasa de fallo). Es la base del "tema que más te costó".
- **Mejor franja**: % completas y % aciertos por franja (6–12, 12–18, 18–24, 0–6).
- **Formato ganador** por área: completas, ♥ y aciertos por tipo de bloque.
- **Curva de olvido personal**: acierto en repasos según los días transcurridos.
- **Tiempo reemplazado** = min Desliz frente a min Reels anotados.

Mostrar intervalos o "n = …" cuando haya pocos datos. **No afirmar tendencias con n < 10.**

## 3. Recomendador (orden del feed)

Un solo archivo `src/recommender.ts`, comentado en español. Rod no elige temas: todo es automático.

1. **Primero:** repasos vencidos de FSRS (máx. 3 al abrir; después, 1 de cada 6 ventanas).
2. **Puerta de dominio:** una ventana con `prerequisitos` no sale hasta que sus prerrequisitos estén vistos y sus conceptos no estén en "fallado" (≥ 2 fallos recientes). Si un concepto falla, se sube la siguiente ventana de repaso de ese concepto o se marca para que Claude escriba una variante (va en el resumen).
3. **Entre cursos disponibles:** Thompson sampling por brazo `curso × tipo_dominante × franja × energía`, con descuento de 0.98 por día. Recompensa: acierto en recall +2, ♥ +2, completa +1, problema ✓ +1, salto rápido −1, 😴 −2.
4. **Exploración:** 1 de cada 8 ventanas sale de un brazo al azar.
5. Dentro de un curso, siempre en orden (`orden`).

## 4. Reportes ("Wrapped")

Una pestaña **Reporte** con 4 escalas: **Hoy, Semana, Mes y Año**. Cada una es una serie de tarjetas deslizables, como Spotify Wrapped, y la de **Hoy** aparece sola al cerrar la primera sesión después de las 21:00.

Tarjetas (si hay datos; si no, se omiten):

1. Minutos en Desliz y minutos de Reels anotados, con la diferencia.
2. Conceptos **nuevos**, **practicados** y **dominados** en el periodo.
3. **El tema al que más tiempo le dedicaste.**
4. **El que más te costó** (dificultad real) y en qué bloque te atoraste.
5. **Lo que mejor recuerdas** y **lo que se te está olvidando** (FSRS con riesgo alto).
6. Tu mejor franja horaria y tu formato ganador.
7. Racha de días y la ventana con más ♥.
8. Tus predicciones: % de acierto, y la más sorprendente (la fallada con mayor seguridad).
9. Inglés: ítems acertados, errores recurrentes y nivel estimado.
10. Una frase tuya de `producir`, para leerla de vuelta.
11. **Comparación con el periodo anterior** (↑/↓), solo si n ≥ 10.

Botón "Compartir" que exporta la tarjeta como imagen PNG (canvas), para guardarla en Fotos.

## 5. Resumen denso para Claude (el puente)

Botón **"Copiar resumen para Claude"** en Reporte. Texto compacto, máx. ~60 líneas y sin prosa:

```
DESLIZ·RESUMEN v2 | 2026-12-20→2026-12-23 | ses 14 | min 212 | reels 180
VELOCIDAD_LECTURA 3.1 pal/s
CURSOS id:orden_actual/total dom% fallados
cohete 7/20 62% [impulso]
CONCEPTOS_EN_RIESGO impulso(0.41) delta-v(0.55)
ATASCOS ventana#bloque x_tiempo
cohete-05#b3 x2.8 | filo-02#b4 x2.1
FORMATO area·tipo completa% ♥ aciertos%
fisica·diagrama 88 6 80 | fisica·texto 61 1 70 | filosofia·audio 92 4 -
FRANJA completa% aciertos% (6-12,12-18,18-24,0-6)
92/81, 75/70, 64/58, 40/35
ABURRE cohete-04, filo-03
DUDAS
cohete-05#b3: "<texto>"
PRODUCIR
cohete-06: "<texto>"
INGLES_ERRORES
"I am agree" → "I agree" (x3)
```

Claude usa esto para escribir el lote siguiente: variantes de lo que fallaste, más del formato que te funciona y respuestas a tus dudas.

## 6. Datos (Dexie, con migración)

```ts
ventanas:  id, curso, orden, area, dificultad, data(json), importada_en
bloques:   [ventana+id], tipo, palabras
eventos:   ++id, sesion, ventana, bloque|null, tipo, valor(json), ts, franja, energia
items:     id, ventana, concepto, fsrs(json), proxima      // recall programados
conceptos: id, dominio, estado, ultima_vez
sesiones:  id, inicio, fin, energia, minutos
diario:    fecha, reels_min, desliz_min, resumen(json)     // snapshot para Wrapped
notas:     ++id, ventana, bloque, texto, ts
```

`diario` guarda un snapshot por día: así los reportes de mes y año no recalculan todo y el historial sobrevive aunque se borren ventanas viejas.

## 7. Orden de construcción

1. **Formato de ventana**: parser de front matter y bloques, validación, sanitización, importar `.zip`/`.md`, render de los 8 tipos.
2. **Medición por bloque** (§2 capa 1) y eventos.
3. **Repasos FSRS** e ítems recall.
4. **Métricas derivadas** y `diario`.
5. **Reporte Hoy** y **Resumen v2**.
6. Recomendador (§3).
7. Reportes Semana / Mes / Año y exportar PNG.
8. Fixture `content/demo-lote/` con 3 ventanas DEMO que usen los 8 tipos de bloque.

Prioridad innegociable: 1, 2, 3 y 5. Con eso ya hay ciclo completo con Claude.

## 8. Pruebas de aceptación

- [ ] Importar `demo-lote` → 3 ventanas, 0 inválidas; un SVG con `<script>` se limpia.
- [ ] Leer un bloque 10 s y otro 2 s → los eventos reflejan ~10 000 ms y ~2 000 ms.
- [ ] Volver a un bloque cuenta como relectura.
- [ ] Un recall fallado reaparece antes que uno acertado.
- [ ] "Copiar resumen" produce el formato v2 exacto.
- [ ] El reporte Hoy muestra solo las tarjetas con datos.
- [ ] Exportar → borrar → restaurar devuelve eventos, ítems FSRS, notas y `diario`.
