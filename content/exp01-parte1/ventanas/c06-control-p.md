---
id: c06
curso: control
fase: F2
orden: 6
tipo: leccion
titulo: "P: empujar en proporción al error"
area: ingenieria
conceptos: [control-proporcional]
prerequisitos: [c05]
dificultad: 2
tiempo_esperado_seg: 270
cond: {mod: T, orden: E}
objetivo: "Calcular la acción de un controlador P y predecir qué pasa con Kp bajo y alto."
sigue: "Si la fuerza se vuelve cero justo en el objetivo… ¿cómo sube el auto una cuesta?"
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2]
  recall:
    - id: c06r1
      concepto: control-proporcional
      fuente: b2
      nivel: recordar
      pregunta: "Si duplicas Kp, ante el mismo error el controlador P…"
      opciones: ["Corrige con el doble de fuerza", "Tarda el doble en corregir", "Deja de oscilar"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "u = Kp · e: con el mismo error, el doble de Kp da el doble de acción."
    - id: c06r2
      concepto: control-proporcional
      fuente: b2
      nivel: aplicar
      pregunta: "En un sistema con mucho retardo, ¿qué esperas con un Kp muy alto?"
      opciones: ["Oscilación", "Una respuesta lenta y suave", "Error cero exacto"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Kp alto con retardo es la regadera: corrección fuerte con información vieja. Lento y suave es lo que da un Kp bajo."
    - id: c06r3
      concepto: control-proporcional
      fuente: b2
      nivel: recordar
      tipo: abierta
      pregunta: "¿Por qué el control P se parece a un resorte?"
      respuesta: "Porque su fuerza crece con la distancia al objetivo y se vuelve cero justo en el objetivo."
      criterios: ["la fuerza crece con el error", "es cero en el objetivo"]
---

:::prediccion {#b1}
momento: antes
concepto: control-proporcional
nivel: aplicar
pregunta: "Un control de crucero calcula: acelerador (%) = 2 × (100 − velocidad). ¿Cuánto acelera a 90 km/h y cuánto a 99 km/h?"
opciones: ["20 % y 2 %: empuja menos al acercarse", "20 % en los dos casos", "2 % y 20 %: empuja más al acercarse"]
correcta: 0
clases: [correcta, concepto, signo]
explica: "A 90 le faltan 10 km/h: 2 × 10 = 20 %. A 99 le falta 1: 2 × 1 = 2 %."
:::

:::texto {#b2 cond="mod:T,orden:E"}
**Control proporcional (P): empujar en proporción al error.**

El **error** es lo que falta: *e = objetivo − medición*. El controlador P calcula su acción así: **u = Kp · e**. A **Kp** se le llama **ganancia**: qué tan fuerte reaccionas a cada unidad de error.

- Kp bajo: tímido. Corrige poco y llega lento.
- Kp alto: agresivo. Llega rápido, pero si hay retardo, se pasa y **oscila**.

Piensa en un **resorte**: entre más lo estiras, más jala, y en su punto de reposo deja de jalar. P hace igual: mucha fuerza lejos del objetivo, cero fuerza justo en el objetivo.
:::

:::ejemplo {#b3}
enunciado: "Crucero con Kp = 2 (acelerador en %), objetivo 100 km/h. ¿Qué hace a 80, 90 y 95 km/h?"
pasos: ["A 80: e = 100 − 80 = 20, así que u = 2 · 20 = 40 %.", "A 90: e = 10, u = 20 %. A 95: e = 5, u = 10 %.", "Conforme se acerca, empuja cada vez menos, y por eso se acerca cada vez más despacio. Llegar rápido al inicio y lento al final es la firma del control P."]
:::

:::ingles {#b4}
concepto: en-vocab-control
modo: elegir
enunciado: "Complete: «The controller output is proportional to the ___.»"
opciones: ["error", "setpoint", "gain"]
correcta: 0
clases: [correcta, par_cruzado, concepto]
explica: "error = lo que falta. setpoint = el objetivo (la referencia). gain = la ganancia, Kp."
:::
