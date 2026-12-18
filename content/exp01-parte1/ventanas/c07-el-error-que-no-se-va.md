---
id: c07
curso: control
fase: F2
orden: 7
tipo: leccion
titulo: "El error que no se va"
area: ingenieria
conceptos: [error-estable]
prerequisitos: [c06]
dificultad: 4
tiempo_esperado_seg: 360
cond: {mod: TD, orden: P}
objetivo: "Calcular dónde se estabiliza un sistema con solo P y explicar por qué nunca llega al objetivo con una perturbación constante."
sigue: "Necesitas un controlador que no se conforme con ningún error. Vas a inventarlo tú."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b1, b2a, b2b]
  recall:
    - id: c07r1
      concepto: error-estable
      fuente: b2a
      nivel: recordar
      pregunta: "¿Por qué un controlador solo-P no llega al objetivo cuando hay una pérdida constante?"
      opciones: ["Necesita algo de error para seguir dando potencia", "Su sensor está mal calibrado", "Su Kp es demasiado alto"]
      correcta: 0
      clases: [correcta, concepto, signo]
      explica: "Sin error, P no da potencia, y la pérdida enfría el cuarto. Subir Kp reduce el error, no lo aumenta."
    - id: c07r2
      concepto: error-estable
      fuente: b1
      nivel: aplicar
      pregunta: "Mismo cuarto (afuera a 10 °C, objetivo 22 °C), ahora con Kp = 1. ¿Dónde se estabiliza?"
      opciones: ["16 °C", "22 °C", "19 °C"]
      correcta: 0
      clases: [correcta, concepto, par_cruzado]
      explica: "1 × (22 − T) = T − 10, así que 32 = 2T y T = 16 °C. 19 °C era con Kp = 3."
    - id: c07r3
      concepto: error-estable
      fuente: b3
      nivel: deducir
      pregunta: "Un dron que solo usa P para mantener su altura flota…"
      opciones: ["Un poco abajo de la altura pedida: la gravedad es una pérdida constante", "Exactamente a la altura pedida", "Un poco arriba de la altura pedida"]
      correcta: 0
      clases: [correcta, concepto, signo]
      explica: "La gravedad jala siempre; para sostenerse, P necesita un error que produzca el empuje."
---

:::problema {#b1 cond="orden:P"}
concepto: error-estable
nivel: aplicar
enunciado: "Un calentador controla un cuarto con P: **potencia = Kp × (22 − T)**. El cuarto pierde calor hacia afuera, que está a 10 °C: **pérdida = 1 × (T − 10)**. La temperatura deja de cambiar cuando lo que entra es igual a lo que sale. Con **Kp = 3**, ¿en qué temperatura se queda? ¿Llega a 22 °C?"
pistas: ["Iguala entrada y salida: 3 × (22 − T) = 1 × (T − 10).", "Desarrolla: 66 − 3T = T − 10, así que 76 = 4T."]
solucion: "T = 19 °C. Se queda 3 °C abajo. Si llegara a 22, el error sería 0, la potencia sería 0 y el cuarto se enfriaría: no puede quedarse ahí."
autocalificar: tres
:::

:::texto {#b2a cond="mod:TD"}
**El error estable es el precio de usar solo P.** El cuarto pierde calor todo el tiempo, así que necesita potencia todo el tiempo. Pero P solo da potencia si hay error. Entonces el sistema se queda donde el error es justo el necesario para producir la potencia que compensa la pérdida. Con Kp = 3, eso pasa a 19 °C.

Subir Kp ayuda: con **Kp = 9** se queda en 20.8 °C. Pero nunca llega a 22, y con retardo un Kp alto te regresa a la regadera.
:::

:::diagrama {#b2b pasos=4 cond="mod:TD"}
<svg viewBox="0 0 360 280" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<g id="p1">
<polyline points="50,30 50,240 300,240"/>
<line x1="50" y1="60" x2="300" y2="60" stroke-width="1.5" stroke-dasharray="6 5"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="56" y="52">objetivo 22 °C</text><text x="20" y="64">22</text><text x="20" y="169">15</text><text x="250" y="258">tiempo</text></g>
</g>
<g id="p2">
<path stroke-width="2.5" d="M50 165C100 112 150 105 300 105"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="150" y="124">Kp = 3 → 19 °C</text></g>
</g>
<g id="p3">
<path class="ac" stroke-width="2.5" d="M50 165C72 88 110 78 300 78"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="160" y="96">Kp = 9 → 20.8 °C</text></g>
</g>
<g id="p4">
<path d="M306 60h8v45h-8"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="318" y="87">3 °C</text><text x="56" y="274">lo que falta al final: el error estable</text></g>
</g>
</svg>
:::

:::texto {#b3}
**Ley general:** con solo P y una perturbación constante, siempre queda un error.

Le pasa al crucero en una subida larga, porque la pendiente lo frena todo el tiempo. Le pasa al calentador en invierno. Y le pasa a cualquier sistema que tenga que sostener algo contra una fuerza que no se va.
:::

:::prediccion {#b4}
momento: despues
concepto: error-estable
nivel: deducir
pregunta: "¿Con qué Kp llegaría exactamente a 22 °C?"
opciones: ["Con ninguno finito: siempre queda algo de error", "Con Kp = 22", "Con Kp = 10"]
correcta: 0
clases: [correcta, concepto, concepto]
explica: "El error estable vale 12 ÷ (Kp + 1): se acerca a cero conforme Kp crece, pero nunca llega."
:::
