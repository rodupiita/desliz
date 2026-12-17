# Desliz — SPEC v3.1 (v0 construible)

> **Para Claude Code (local, en la compu Windows de Rod):** construye exactamente lo que dice este documento, **por hitos (sección 14)**, sin agregar funciones fuera del alcance. Las reglas de trabajo están en `CLAUDE.md`.

---

## 0. Qué es y para qué

Desliz es una app personal para el iPhone de Rod que ocupa el lugar de Reels y TikTok (hoy unas 5 horas al día en ratos sueltos de 20 a 60 minutos).

- Se abre **directo en contenido**: cero menús y cero decisiones, igual que TikTok.
- Combina **un eje profundo** (un arco que construye algo) con **carriles de salida** (inglés, variado, repaso) para cuando el eje cansa.
- **Registra cada deslizada** en una base de datos local de su comportamiento y **aprende** qué carril y qué modo le funcionan según la hora y la energía.
- Es solo para Rod: sin cuentas, sin servidor y sin IA dentro de la app. Costo: $0.

## 1. Criterio de éxito y criterio para matarla

- **v0 terminada** = instalada en el iPhone de Rod, con el lote 001 importado, y registrando eventos.
- **Prueba de 14 días** desde la instalación. Rod anota cada noche su tiempo de Instagram + TikTok de *Tiempo en pantalla* (pantalla "Mi patrón" → campo "Reels hoy").
- **Si el promedio de Desliz es menor a 30 min/día, o los Reels no bajan, se detiene y se rediseña.** No se agregan funciones hasta pasar esta prueba.

## 2. Alcance v0

**Entra:** feed vertical, carriles, botones de acción, check-in de energía, registro de eventos, recomendador (Thompson sampling), pantalla "Mi patrón", importar y exportar JSON, PWA instalable, despliegue en GitHub Pages.

**No entra (fases posteriores):** repetición espaciada (FSRS), IA en vivo, voces neuronales, sincronización en la nube, imágenes generadas, notificaciones.

## 3. Stack

- Vite + React + TypeScript
- `vite-plugin-pwa` (funciona sin conexión, instalable)
- Dexie (IndexedDB) para la base de datos local
- `zod` para validar lotes importados
- Sin backend. Despliegue en **GitHub Pages** con GitHub Actions. Repo `desliz`, **público** (Actions gratis; el repo no lleva datos personales, porque los datos viven solo en el iPhone).

## 4. Pantallas

1. **Feed** (pantalla inicial, siempre). Una carta a pantalla completa y deslizar hacia arriba para la siguiente. Retoma justo donde se quedó.
2. **Check-in** (hoja inferior, 1 toque, solo si pasaron más de 45 minutos desde la última sesión): 🔋 bajo / medio / alto. Se puede ignorar y se queda en "desconocido".
3. **Mi patrón**: estadísticas (sección 9) y el campo "Reels hoy (min)".
4. **Ajustes**: importar lote, exportar todo, borrar datos (con confirmación).

Navegación: un ícono pequeño arriba a la derecha abre Mi patrón y Ajustes. Nada más.

## 5. Carriles y modos

**Carriles:**

| id | qué es |
|---|---|
| `eje` | El arco profundo activo. Progresa en orden (`step`). |
| `ingles` | Inglés: vocabulario en contexto, mini lecturas, preguntas. |
| `variado` | Filosofía, español, historia, ciencia y cualquier otro tema, con mini arcos de 3 a 5 cartas para que no sean datos sueltos. |
| `repaso` | Cartas ya vistas que tuvieron pregunta, para volver a contestarlas (en v0, simple: se repiten las falladas 3 o más sesiones después). |

**Modos** (cada carta tiene uno): `complejo`, `suelto`, `reflexivo`, `practico`.

**Botones en cada carta:**

- **⇄ Otro carril**: salta a otro carril sin castigo. Es la salida cuando el eje cansa.
- **😴 Me aburre**: penaliza esa combinación de carril y modo. Si pasa 2 veces seguidas en un carril, ese carril queda fuera hasta la siguiente sesión.
- **➕ Más así**: premio fuerte.
- **🔊 Escuchar**: `speechSynthesis`, voz es-MX, o en-US en el carril de inglés.
- **🔖 Guardar**.

## 6. Formato de carta (lote JSON)

```json
{
  "lote": "001",
  "creado": "2026-12-17",
  "arcos": [
    { "id": "recomendador", "carril": "eje", "titulo": "Cómo te atrapa un feed (y cómo construir el tuyo)", "meta": "Entender y modificar el recomendador de Desliz" }
  ],
  "cartas": [
    {
      "id": "rec-01",
      "carril": "eje",
      "arco": "recomendador",
      "paso": 1,
      "modo": "suelto",
      "formato": "texto",
      "titulo": "string",
      "cuerpo": "string (markdown simple, máx. ~120 palabras)",
      "media": { "tipo": "youtube", "id": "VIDEO_ID", "inicio": 0, "fin": 60 },
      "pregunta": {
        "tipo": "opcion | prediccion | abierta",
        "texto": "string",
        "opciones": ["a", "b", "c"],
        "correcta": 1,
        "explica": "string"
      },
      "lectura_seg": 30
    }
  ]
}
```

- `media` y `pregunta` son opcionales. `formato` puede ser `texto | video | pregunta | reto`.
- En las preguntas, la app **no deja avanzar sin contestar**, salvo con ⇄ u 😴. Las preguntas `abierta` guardan el texto de Rod.
- Validar con `zod`. Si una carta es inválida, se salta y se reporta cuál, sin tumbar la importación.
- Un `id` repetido actualiza la carta y conserva su historial.

## 7. Base de datos (Dexie)

```ts
cards:    id, carril, arco, paso, modo, formato, data (json), importada_en
sessions: id, inicio, fin, energia ('bajo'|'medio'|'alto'|'?'), cartas_vistas
events:   ++id, session_id, card_id, carril, modo, ts, hora (0-23), dia_semana,
          energia, dwell_ms, completa (bool), accion
          ('siguiente'|'otro_carril'|'aburre'|'mas'|'guardar'|'escuchar'|'responder'),
          correcta (bool|null), respuesta (string|null)
arms:     key ('carril|modo|energia'), a, b        // Beta(a, b)
progress: arco, paso_actual
daily:    fecha, reels_min, desliz_min             // desliz_min se calcula
```

- `dwell_ms` se mide solo con la pestaña visible (`visibilitychange`).
- `completa` = `dwell_ms` ≥ 70% de `lectura_seg`, o la pregunta contestada.
- **Esta base de datos es el producto principal.** Nunca se borra nada sin confirmación.

## 8. Recomendador v0 (Thompson sampling)

1. **Contexto** = energía de la sesión ('?' si no hubo check-in).
2. Para cada brazo `carril|modo|energia` con cartas disponibles, muestrear `θ ~ Beta(a, b)`. Elegir el mayor.
3. Dentro del brazo:
   - en `eje`, la siguiente carta no vista del arco activo, en orden de `paso`;
   - en los otros carriles, la siguiente del mini arco en curso o una nueva.
4. **Recompensa** al salir de la carta:
   - `mas` → a += 2
   - `completa` (o pregunta contestada) → a += 1
   - salto en menos de 2 s → b += 1
   - `aburre` → b += 2
   - `otro_carril` → b += 0.5 (es una salida, no un castigo fuerte)
5. **Inicio:** a = b = 1. **Piso de exploración:** al menos 1 de cada 8 cartas viene de un brazo al azar.
6. **Regla de profundidad:** si el eje no apareció en las últimas 10 cartas y no está bloqueado por aburrimiento, se fuerza una carta del eje.

El código del recomendador va en **un solo archivo** (`src/recommender.ts`), comentado en español, porque Rod lo va a estudiar y modificar en el arco 1.

## 9. Mi patrón

- Minutos en Desliz hoy y en los últimos 7 días, contra los "Reels hoy" que anota Rod.
- Por carril y por modo: cartas vistas, % completadas, % aburre.
- Una tabla por **hora del día × modo** con el % completadas: el mapa de "a qué hora me entra qué".
- Los brazos con su a y b, para ver lo que el algoritmo cree de él.
- Botón **"Copiar resumen para Claude"**: genera el **resumen denso**, que es todo lo que Claude necesita para crear el siguiente lote sin gastar tokens en contexto. Formato exacto (máx. ~40 líneas, sin prosa):

```
DESLIZ·RESUMEN v1 | desde 2026-12-20 hasta 2026-12-23 | sesiones 14 | min 212 | reels_prom 180
ARCO eje:recomendador paso 6/8 | aciertos 5/7
BRAZOS (carril·modo·energía: a/b → media, n)
eje·complejo·alto 9/3 0.75 n10 | eje·complejo·bajo 2/6 0.25 n6 | variado·reflexivo·bajo 8/2 0.80 n8 | ...
HORA×MODO %completa (franjas 6-12,12-18,18-24,0-6)
complejo 71,55,30,12 | suelto 60,62,80,85 | reflexivo ... | practico ...
ABURRE top: id-01(2) en-03(1)
FALLADAS: rec-05, es-02
ABIERTAS:
rec-07: "<respuesta de Rod>"
GUARDADAS: id-03, rec-04
```

## 10. Importar y exportar

- **Importar:** pegar el JSON o elegir un archivo `.json`.
- **Exportar:** un `.json` con todas las tablas (respaldo semanal).
- Al abrir, si pasaron más de 7 días sin exportar, aviso discreto: "Respalda tus datos".

## 11. Aprendizaje durante la construcción (obligatorio)

Rod no quiere solo recibir el programa. Al terminar, Claude Code crea `content/lote-000-como-se-hizo.json`: **6 cartas del carril `eje`, arco `como-se-hizo`**, que explican con sus propios archivos:

1. Qué es una PWA y por qué se instala desde Safari.
2. Qué es IndexedDB/Dexie y dónde viven sus datos.
3. Cómo funciona `recommender.ts`, con el fragmento real de código.
4. Qué hace GitHub Pages y qué pasa al hacer `git push`.
5. Una pregunta de predicción: "Si cambio la recompensa de 'aburre' de 2 a 5, ¿qué pasará con el feed?".
6. Un **reto**: un cambio pequeño que Rod hará en el código con ayuda (por ejemplo, agregar el botón "Me lo sé" que suma al repaso).

## 12. Pruebas de aceptación

- [ ] `npm run build` sin errores; la app funciona sin conexión tras la primera carga.
- [ ] Se importa `desliz-lote-001.json` y se reportan 0 cartas inválidas.
- [ ] Al abrir, aparece una carta en menos de 1 s, sin menús.
- [ ] 20 deslizadas generan 20 eventos con `dwell_ms` y `accion` correctos.
- [ ] 2 "Me aburre" seguidos en un carril lo sacan de la sesión.
- [ ] Mi patrón muestra la tabla hora × modo y "Copiar resumen" funciona.
- [ ] El export y luego un import en un navegador limpio restauran todo.
- [ ] Publicado en `https://<usuario>.github.io/desliz/` e instalado en el iPhone desde Safari → Compartir → Agregar a inicio.

## 13. Pasos de Rod

1. Descomprimir `desliz-kit` en una carpeta, por ejemplo `C:\Users\<tú>\desliz`.
2. Abrir esa carpeta en la terminal y correr `claude`. Pegar el encargo de `PEGAR-EN-CLAUDE-CODE.txt`.
3. Cuando pida iniciar sesión en GitHub o crear el repo, lo haces tú (Claude Code te dice qué escribir).
4. En el iPhone: abrir la URL en **Safari** → Compartir → Agregar a pantalla de inicio. Usarla siempre desde el ícono.
5. Desde el hito 1, **usarla en vez de Reels**, aunque falten piezas. Cada noche anotar "Reels hoy".
6. Cada 3 o 4 días pegar "Copiar resumen" en el chat de Claude para recibir el siguiente lote.

## 14. Hitos (construir y usar en paralelo)

Cada hito termina igual: `npm run build` sin errores → commit → push → despliegue en Pages → Claude Code le dice a Rod **qué probar en el iPhone (máx. 3 cosas)** y **espera su OK** antes del siguiente hito.

| Hito | Entrega | Rod puede… |
|---|---|---|
| **H0. Tubería** | Repo `desliz` público, Vite + React + TS, `base: '/desliz/'`, GitHub Actions publicando en Pages, una pantalla "Hola Desliz". | Abrir la URL en su iPhone. |
| **H1. Núcleo usable** | PWA instalable y sin conexión, Dexie (sección 7), feed a pantalla completa, botones (sección 5), importar lote (sección 10), registro de eventos. Carriles en rotación simple mientras no exista el recomendador. `desliz-lote-001.json` precargado. | **Empezar a usarla en lugar de Reels.** Cada evento ya se guarda. |
| **H2. Aprende** | `recommender.ts` (sección 8) y check-in de energía. | Notar que el feed se adapta. |
| **H3. Se mira** | Mi patrón (sección 9) con el resumen denso, "Reels hoy", exportar y aviso de respaldo. | Copiar su resumen y pedir el lote 002. |
| **H4. Aprendes tú** | `content/lote-000-como-se-hizo.json` (sección 11), importado. | Hacer el reto de modificar el algoritmo. |

Prioridad: si el tiempo se acaba, H1 es lo único innegociable. H1 debe estar en el iPhone **el mismo día** en que se empieza.
