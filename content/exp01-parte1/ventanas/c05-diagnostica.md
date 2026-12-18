---
id: c05
curso: control
fase: F1
orden: 5
tipo: practica
titulo: "Diagnostica el lazo"
area: ingenieria
conceptos: [diagnostico-lazo]
prerequisitos: [c04]
dificultad: 2
tiempo_esperado_seg: 480
cond: {practica: si}
objetivo: "Identificar las 7 piezas de un lazo en sistemas que no has estudiado: mecánicos, biológicos y económicos."
sigue: "Mañana: el controlador más simple que existe, y por qué nunca llega del todo."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2, b3, b4, b5]
  recall:
    - id: c05r1
      concepto: diagnostico-lazo
      fuente: b5
      nivel: recordar
      pregunta: "En el tinaco, ¿qué pieza mide el nivel del agua?"
      opciones: ["El flotador", "La válvula de entrada", "El tubo de salida"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "El flotador es el sensor. La válvula es el actuador."
    - id: c05r2
      concepto: diagnostico-lazo
      fuente: b4
      nivel: recordar
      pregunta: "En la política de Banxico, ¿cuál es el actuador?"
      opciones: ["La tasa de interés", "La inflación", "El índice de precios (INPC)"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "La inflación es lo que se quiere controlar. El INPC es el sensor. La tasa de interés es la palanca que Banxico mueve."
    - id: c05r3
      concepto: diagnostico-lazo
      fuente: b2
      nivel: deducir
      pregunta: "El aire acondicionado de un carro mantiene la cabina a 20 °C. ¿Cuál es la perturbación?"
      opciones: ["El sol que calienta la cabina", "El compresor del aire", "El termómetro de la cabina"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "El compresor es el actuador y el termómetro es el sensor. La perturbación es lo que empuja desde fuera."
---

:::texto {#b1}
**Cuatro sistemas, cuatro lazos.** En cada uno identifica **objetivo, sensor, controlador, actuador, planta, perturbación** y si la retroalimentación es **negativa o positiva**. Son 7 piezas.

Hazlo en tu cabeza o en papel antes de ver la solución, y luego cuenta cuántas acertaste. Dos tienen reloj; las otras dos no.
:::

:::problema {#b2 reloj=90}
concepto: diagnostico-lazo
nivel: aplicar
enunciado: "**El control de crucero** de un auto en carretera."
pistas: []
solucion: "Objetivo: la velocidad elegida. Sensor: el sensor de velocidad. Controlador: la computadora del auto. Actuador: el acelerador y el motor. Planta: el auto. Perturbación: subidas, viento, carga. Retroalimentación negativa."
autocalificar: {escala: 7}
:::

:::problema {#b3}
concepto: diagnostico-lazo
nivel: aplicar
enunciado: "**Tu pupila.**"
pistas: []
solucion: "Objetivo: que a la retina llegue la luz adecuada. Sensor: la retina. Controlador: el tronco del encéfalo, como reflejo automático. Actuador: el músculo del iris. Planta: la pupila. Perturbación: los cambios de luz. Retroalimentación negativa."
autocalificar: {escala: 7}
:::

:::problema {#b4 reloj=90}
concepto: diagnostico-lazo
nivel: aplicar
enunciado: "**Banxico y la inflación.**"
pistas: []
solucion: "Objetivo: inflación de 3 % anual. Sensor: el índice de precios (INPC), que mide el INEGI. Controlador: la Junta de Gobierno de Banxico. Actuador: la tasa de interés objetivo. Planta: la economía. Perturbación: el precio del petróleo, el tipo de cambio, una sequía. Retroalimentación negativa, con mucho retardo."
autocalificar: {escala: 7}
:::

:::problema {#b5}
concepto: diagnostico-lazo
nivel: aplicar
enunciado: "**El flotador del tinaco.**"
pistas: []
solucion: "Objetivo: tinaco lleno. Sensor: el flotador. Controlador: la palanca del flotador. Actuador: la válvula de entrada. Planta: el tinaco. Perturbación: el agua que se usa en la casa. Retroalimentación negativa. Ojo: aquí sensor, controlador y actuador son casi una sola pieza mecánica."
autocalificar: {escala: 7}
:::

:::producir {#b6}
concepto: diagnostico-lazo
consigna: "Ahora uno de tu vida: tu ánimo, tu rutina de gym, tu dinero o tu uso de TikTok. Diagnostica su lazo en 2 líneas. ¿Es negativo o positivo? ¿Dónde está el retardo?"
criterios: [objetivo, sensor, actuador, signo, retardo]
:::
