---
id: c02
curso: control
fase: F1
orden: 2
tipo: leccion
titulo: "La regadera"
area: ingenieria
conceptos: [oscilacion-retardo]
prerequisitos: [c01]
dificultad: 2
tiempo_esperado_seg: 270
cond: {mod: TD}
objetivo: "Explicar por qué un retardo convierte una corrección fuerte en oscilación, y qué hacer al respecto."
sigue: "Hay máquinas que no miden nada y aun así funcionan… hasta que algo cambia."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2a, b2b]
  recall:
    - id: c02r1
      concepto: oscilacion-retardo
      fuente: b2a
      nivel: recordar
      pregunta: "¿Cuál es la causa principal de que la regadera oscile?"
      opciones: ["El retardo entre tu giro y lo que sientes", "Que giras demasiado poco", "Que el agua caliente se acaba"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "Corriges con información de hace 5 segundos: cuando sientes el efecto, ya corregiste de más."
    - id: c02r2
      concepto: oscilacion-retardo
      fuente: b3
      nivel: aplicar
      pregunta: "Si el retardo de un sistema aumenta, tus correcciones deben ser…"
      opciones: ["Más suaves y más espaciadas", "Más fuertes, para compensar", "Iguales: el retardo no importa"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "Con más retardo, una corrección fuerte llega más tarde y empuja de más durante más tiempo."
    - id: c02r3
      concepto: oscilacion-retardo
      fuente: b3
      nivel: deducir
      pregunta: "Un dron recibe su posición por GPS con medio segundo de atraso. Si su piloto automático corrige con mucha fuerza, ¿qué esperas ver?"
      opciones: ["Que oscile alrededor del punto", "Que llegue más rápido y más preciso", "Que se quede corto, sin oscilar"]
      correcta: 0
      clases: [correcta, signo, par_cruzado]
      explica: "Es la regadera con hélices: información vieja más corrección fuerte da oscilación. Quedarse corto sin oscilar es lo que pasa con correcciones débiles."
---

:::prediccion {#b1}
momento: antes
concepto: oscilacion-retardo
nivel: deducir
pregunta: "El agua tarda 5 segundos en llegar de la llave a tu cuerpo. Está fría. Giras hacia lo caliente, esperas 1 segundo, sigue fría, giras más, y otra vez. ¿Qué pasa después?"
opciones: ["Te quemas y, al corregir, te congelas: oscila", "Llega justo a tibia", "Se queda fría: el calentador no alcanza"]
correcta: 0
clases: [correcta, concepto, concepto]
explica: "Seguiste corrigiendo un error que ya estaba corregido, solo que todavía no lo sentías."
:::

:::texto {#b2a cond="mod:TD"}
**El problema no es tu mano: es el retardo.** Tu sensor, la piel, te dice cómo estaba el agua hace 5 segundos. Corriges con información vieja.

Cuando por fin sientes el calor, llevas 5 segundos girando de más, y te pasas. Corriges hacia lo frío… con el mismo retardo. Así nace una **oscilación**: no por falta de corrección, sino por corregir fuerte con datos atrasados.
:::

:::diagrama {#b2b pasos=4 cond="mod:TD"}
<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<g id="p1">
<polyline points="58,20 58,220 345,220"/>
<line x1="58" y1="120" x2="345" y2="120" stroke-width="1.5" stroke-dasharray="6 5"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="8" y="124">tibia</text><text x="8" y="34">caliente</text><text x="8" y="216">fría</text><text x="292" y="240">tiempo</text></g>
</g>
<g id="p2">
<g fill="currentColor" stroke="none"><path d="M70 232l-5 9h10z"/><path d="M82 232l-5 9h10z"/><path d="M94 232l-5 9h10z"/><text x="64" y="262" font-size="12">tus giros</text></g>
</g>
<g id="p3">
<path class="ac" stroke-width="3" d="M58 190L100 190C128 190 138 52 168 52C194 52 214 176 244 176C268 176 288 96 310 96C326 96 338 124 345 121"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="140" y="42">te quemas</text><text x="214" y="198">te congelas</text></g>
</g>
<g id="p4">
<path d="M70 168v10M70 173h30M100 168v10"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="64" y="160">retardo</text></g>
</g>
</svg>
:::

:::texto {#b3}
**La regla que vas a ver toda la semana: más retardo exige correcciones más suaves.**

Con retardo, una corrección fuerte llega tarde y empuja de más. La salida no es dejar de corregir: es corregir poco y **esperar al menos el retardo** antes de volver a corregir, para decidir con información nueva.

Maxwell vio lo mismo en los reguladores que *cazaban*. Y lo vas a ver en un banco central que sube la tasa de interés: sus efectos tardan meses en notarse.
:::

:::problema {#b4}
concepto: oscilacion-retardo
nivel: aplicar
enunciado: "Tu regadera tarda 5 segundos en responder. Escribe o piensa una estrategia de giros —cuánto giras y cada cuánto— que no te queme."
pistas: ["¿Cada cuánto tienes información nueva de verdad?", "Gira poco, y espera al menos 5 segundos antes del siguiente giro."]
solucion: "Giros pequeños y una espera de 5 segundos o más entre giros. Así cada corrección usa información actualizada y no se acumulan correcciones que todavía no sientes."
autocalificar: tres
:::
