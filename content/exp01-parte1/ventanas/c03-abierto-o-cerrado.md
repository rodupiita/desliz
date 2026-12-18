---
id: c03
curso: control
fase: F1
orden: 3
tipo: leccion
titulo: "Lazo abierto o lazo cerrado"
area: ingenieria
conceptos: [lazo-abierto, lazo-cerrado, anticipativo]
prerequisitos: [c02]
dificultad: 1
tiempo_esperado_seg: 270
cond: {mod: T}
objetivo: "Distinguir un lazo abierto de uno cerrado y saber cuándo conviene cada uno."
sigue: "Cerrar el lazo puede estabilizar… o hacer que todo explote. Depende de un signo."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2]
  recall:
    - id: c03r1
      concepto: lazo-abierto
      fuente: b2
      nivel: recordar
      pregunta: "¿Qué le falta a un sistema de lazo abierto?"
      opciones: ["Medir el resultado y usarlo para decidir", "Un actuador que ejecute la acción", "Un objetivo"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Un lazo abierto actúa, pero nunca mira el resultado. Sí tiene actuador y objetivo."
    - id: c03r2
      concepto: anticipativo
      fuente: b3
      nivel: recordar
      pregunta: "El horno sube la potencia apenas detecta que abriste la puerta, antes de que baje la temperatura. Eso es…"
      opciones: ["Control anticipativo (feedforward)", "Lazo abierto puro", "Retroalimentación positiva"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Mide la perturbación (la puerta abierta) y actúa antes de que aparezca el error."
    - id: c03r3
      concepto: lazo-abierto
      fuente: b3
      nivel: deducir
      pregunta: "¿En cuál de estos casos conviene más un lazo abierto?"
      opciones: ["Una lavadora: la carga cambia poco y un error no es grave", "El piloto automático de un avión", "La temperatura de una incubadora para bebés"]
      correcta: 0
      clases: [correcta, concepto, concepto]
      explica: "El lazo abierto conviene cuando las perturbaciones son pequeñas o predecibles y un error sale barato."
---

:::prediccion {#b1}
momento: antes
concepto: lazo-abierto
nivel: deducir
pregunta: "Dos sistemas de riego: uno riega 20 minutos cada mañana con un temporizador; el otro riega hasta que un sensor de humedad marca «húmedo». Anoche llovió fuerte. ¿Qué pasa hoy?"
opciones: ["El del temporizador riega igual, aunque no haga falta", "El del sensor riega de más: la lluvia lo confunde", "Los dos riegan igual"]
correcta: 0
clases: [correcta, par_cruzado, concepto]
explica: "El temporizador no mide el resultado: sigue su plan aunque el mundo haya cambiado."
:::

:::texto {#b2 cond="mod:T"}
**Lazo abierto:** actúa según un plan y nunca mira el resultado. El temporizador del riego, el microondas que calienta 1 minuto, una receta. Es simple y barato, pero ciego: si algo cambia —llueve, el plato está congelado— no se entera.

**Lazo cerrado:** mide el resultado y usa esa medición para decidir. El termostato, el control de crucero, tú manejando. Puede corregir lo que no previó.

**Cerrar el lazo** es conectar el sensor con la decisión. Tiene un costo: ya viste en la regadera que un lazo cerrado mal ajustado oscila. Un lazo abierto nunca oscila por culpa de la retroalimentación.
:::

:::texto {#b3}
**Lazo abierto no es «malo».** Un semáforo de tiempo fijo, una lavadora con programa, el riego por temporizador: funcionan bien cuando las perturbaciones son pequeñas o predecibles, o cuando el sensor sería caro o frágil.

Los sistemas reales casi siempre combinan las dos ideas. Un horno bueno, cuando detecta que abriste la puerta, sube la potencia **antes** de que baje la temperatura: mide la perturbación y se adelanta. Eso se llama **control anticipativo** (*feedforward*). No espera al error; actúa sobre la causa.

Pero el anticipativo solo corrige lo que sabe medir. Lo que no previó —una corriente de aire, una bandeja más pesada— lo arregla el lazo cerrado, que mira el resultado. Por eso se usan juntos: el anticipativo para lo previsible y la retroalimentación para todo lo demás.

Un buen conductor hace lo mismo: ve la subida y acelera antes de perder velocidad.
:::

:::ingles {#b4}
concepto: en-vocab-control
modo: elegir
enunciado: "Complete: «A thermostat is a ___-loop system: it measures the temperature and corrects.»"
opciones: ["closed", "open", "feedforward"]
correcta: 0
clases: [correcta, par_cruzado, concepto]
explica: "closed-loop = lazo cerrado (mide y corrige). open-loop = lazo abierto. feedforward = anticipativo."
:::
