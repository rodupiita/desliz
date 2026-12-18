---
id: c11
curso: control
fase: F2
orden: 11
tipo: lab
titulo: "Laboratorio 1: el calentador"
area: ingenieria
conceptos: [sintonizar, error-estable, accion-integral]
prerequisitos: [c10]
dificultad: 3
tiempo_esperado_seg: 600
cond: {lab: calentador}
objetivo: "Sintonizar un controlador real hasta cumplir una especificación, y notar cómo cambia la respuesta con cada perilla."
sigue: "Mañana: por qué todo oscila, cómo se califica un control y cómo se balancea un cohete."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b3]
  recall:
    - id: c11r1
      concepto: accion-integral
      fuente: b3
      nivel: aplicar
      pregunta: "En el laboratorio, al subir Ki desde 0, el error final…"
      opciones: ["Desaparece casi por completo", "Crece", "No cambia"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "La I no se conforma con ningún error: lo lleva a cero, también después de abrir la ventana."
    - id: c11r2
      concepto: sintonizar
      fuente: b3
      nivel: aplicar
      pregunta: "Si con Ki alto aparece mucho sobreimpulso, ¿qué ajustas?"
      opciones: ["Bajas Ki, o subes un poco Kd", "Subes Ki", "Subes Kp al máximo"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "Menos memoria (Ki) o más freno (Kd) reducen el sobreimpulso."
---

:::texto {#b1}
**Laboratorio 1: el calentador.** Vas a sintonizar un controlador de verdad: el modelo tiene retardo, ruido en el sensor y una ventana que se abre a los 40 minutos.

**Meta:** sobreimpulso ≤ 10 %, asentamiento ≤ 20 min (dentro de ±0.5 °C) y error final ≤ 0.3 °C, también después de la ventana.

Empieza solo con P. Cada simulación queda registrada: aquí no hay intentos malos, hay datos.
:::

:::prediccion {#b2}
momento: antes
concepto: error-estable
nivel: deducir
pregunta: "Antes de tocar nada: con solo P (Ki = 0, Kd = 0), ¿podrás cumplir el error final ≤ 0.3 °C?"
opciones: ["No: con una pérdida constante, P siempre deja error", "Sí, con un Kp suficientemente alto", "Sí, pero solo antes de que se abra la ventana"]
correcta: 0
clases: [correcta, concepto, concepto]
explica: "Para bajar el error a 0.3 °C con solo P necesitarías un Kp tan alto que, con retardo, el sistema oscilaría."
:::

:::lab {#b3}
src: labs/control-lab.html
escenario: calentador
reloj: 0
pistas: true
:::

:::texto {#b4}
**Lo que acabas de hacer se llama sintonizar** (*tuning*). Si agregaste I y viste que el error se iba pero aparecía el sobreimpulso, viste las dos caras de la memoria. Si subiste Kp hasta que oscilara, encontraste el límite que Maxwell describió en 1868.

Hay métodos sistemáticos para sintonizar sin adivinar, como el de Ziegler y Nichols (1942). Llegan en la siguiente fase. Por hoy importa lo que sentiste en los dedos: qué hace cada perilla.
:::

:::producir {#b5}
concepto: metacognicion
consigna: "¿Qué estrategia usaste para mover las perillas? Descríbela tal como fue, aunque haya sido al azar. Después la comparo con tu registro real."
criterios: []
:::
