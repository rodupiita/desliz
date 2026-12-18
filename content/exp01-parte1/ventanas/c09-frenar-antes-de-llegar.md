---
id: c09
curso: control
fase: F2
orden: 9
tipo: leccion
titulo: "D: frenar antes de llegar"
area: ingenieria
conceptos: [accion-derivativa, ruido]
prerequisitos: [c08]
dificultad: 4
tiempo_esperado_seg: 300
cond: {mod: T, orden: E}
objetivo: "Explicar qué hace la acción derivativa, calcularla y saber por qué en la práctica se filtra o se omite."
sigue: "Ya tienes las tres piezas. Caben en una sola línea de código."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2]
  recall:
    - id: c09r1
      concepto: accion-derivativa
      fuente: b2
      nivel: recordar
      pregunta: "¿A qué reacciona la acción derivativa?"
      opciones: ["A qué tan rápido cambia el error", "Al error acumulado", "Al tamaño del error en este instante"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "D mira la velocidad de cambio. El acumulado es I; el tamaño actual es P."
    - id: c09r2
      concepto: ruido
      fuente: b3
      nivel: recordar
      pregunta: "¿Por qué muchos controladores reales filtran la D o no la usan?"
      opciones: ["Porque amplifica el ruido del sensor", "Porque produce error estable", "Porque hace al sistema más lento"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Un temblor pequeño y rápido en la medición es un cambio grande por segundo: D lo toma como emergencia."
    - id: c09r3
      concepto: accion-derivativa
      fuente: b2
      nivel: deducir
      pregunta: "En la suspensión de un carro, ¿qué pieza hace el papel de D?"
      opciones: ["El amortiguador", "El resorte", "La llanta"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "El amortiguador se opone a la velocidad del movimiento; el resorte, a la distancia (eso es P)."
---

:::prediccion {#b1}
momento: antes
concepto: accion-derivativa
nivel: deducir
pregunta: "Vas en bici hacia un alto. Caso A: a 20 m del alto vas muy rápido. Caso B: a 20 m vas lento. ¿En cuál frenas más fuerte?"
opciones: ["En A: importa qué tan rápido se acorta la distancia", "Igual: estás a la misma distancia", "En B: vas lento y puedes frenar más"]
correcta: 0
clases: [correcta, par_cruzado, signo]
explica: "No basta con saber cuánto falta: importa qué tan rápido te acercas. Esa es la idea de la acción derivativa."
:::

:::texto {#b2 cond="mod:T,orden:E"}
**Acción derivativa (D): frenar mirando la velocidad.**

D mira qué tan rápido cambia el error: **u_D = Kd · (cambio del error ÷ tiempo)**. Si el error se achica rápido —vas directo al objetivo a toda velocidad—, D empuja en contra y **frena antes de llegar**. Así reduce el sobreimpulso y calma las oscilaciones.

Si viste osciladores amortiguados en Oscilaciones y Ondas, es eso: D agrega **amortiguamiento**. En un carro es el **amortiguador**; el resorte sería P.

La familia completa: **P mira el presente, I el pasado y D el futuro inmediato.**
:::

:::texto {#b3}
**El lado oscuro de D: el ruido.** Ningún sensor es perfecto; su lectura tiembla un poco. Si la temperatura salta 0.2 °C en una décima de segundo por puro ruido, D calcula un cambio de 2 °C por segundo y reacciona como ante una emergencia. El actuador empieza a temblar.

Por eso, en la práctica, la derivada casi siempre se **filtra** (se suaviza antes de usarla), o se calcula sobre la medición y no sobre el error, para que un cambio brusco del objetivo no provoque un golpe. Y muchísimos controladores en la industria usan solo **PI**: la D ayuda en sistemas rápidos o difíciles de frenar, como un dron o un cohete, y estorba en sistemas lentos y ruidosos.

La regla: D es una herramienta para frenar, no un ingrediente obligatorio.
:::

:::ejemplo {#b4}
enunciado: "Kd = 0.5. ¿Cuánto frena D en cada caso?"
pasos: ["Caso 1: el error pasa de 10 a 6 en 1 segundo. Cambio = (6 − 10) ÷ 1 = −4 por segundo.", "u_D = 0.5 · (−4) = −2. Es negativo: resta potencia, frena.", "Caso 2: el error pasa de 6 a 5.8 en 1 segundo. Cambio = −0.2, así que u_D = −0.1. Casi no frena: ya te acercas despacio."]
:::
