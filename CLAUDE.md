# Desliz — reglas para Claude Code

Proyecto personal de Rod: una PWA para su iPhone que reemplaza Reels/TikTok. La especificación completa está en `docs/SPEC.md`. Léela antes de cualquier cambio.

## Quién es Rod y cómo trabajar con él
- Estudiante de ingeniería (ICE, IPN). **No programa**, pero quiere **criterio**: entender qué es cada pieza y qué cambiaría, no la sintaxis carácter por carácter.
- Habla español. Responde siempre en español, directo y sin relleno.
- Usa **Windows** (PowerShell). Tiene Node.js y cuenta de GitHub. Cuando él tenga que hacer algo (iniciar sesión, aprobar, abrir una URL), dile exactamente qué hacer en 1–2 líneas.
- Distingue hecho, inferencia y suposición cuando expliques algo.
- Cuando algo no se pueda o sea mala idea, díselo con la razón. No le des la razón por darla.

## Reglas del proyecto
1. **Trabaja por hitos** (`docs/SPEC.md` §14). Al cerrar cada hito: build sin errores → commit → push → despliegue → dile a Rod qué probar en su iPhone (máx. 3 cosas) y **espera su OK**.
2. **No agregues nada fuera del alcance** de §2. Si Rod pide algo nuevo antes de la prueba de 14 días (§1), anótalo en `docs/IDEAS.md` y sigue.
3. **Costo $0.** Nada de servicios de paga, tarjetas ni APIs con llave. Si algo lo requiriera, detente y avisa.
4. **La base de datos es el producto.** Nunca borres ni migres datos sin una migración de Dexie y confirmación de Rod.
5. **Explica al construir.** Al terminar cada hito escribe en `docs/BITACORA.md`, con 3 líneas por hito: qué se hizo, qué pieza nueva apareció y para qué sirve, y una cosa que Rod podría cambiar él mismo.
6. `src/recommender.ts` va comentado en español, en un solo archivo: Rod lo va a estudiar y modificar.
7. iPhone primero: probar en tamaño móvil, `playsinline` en videos, áreas seguras (`env(safe-area-inset-*)`), sin hover.
