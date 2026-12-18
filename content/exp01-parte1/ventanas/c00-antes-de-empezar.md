---
id: c00
curso: control
fase: F0
orden: 0
tipo: test
momento: pre
titulo: "Antes de empezar"
area: ingenieria
conceptos: []
prerequisitos: []
dificultad: 1
tiempo_esperado_seg: 420
objetivo: "Medir lo que ya sabes y tu velocidad de lectura base, antes de enseñarte nada."
sigue: "Ahora sí: TikTok es una máquina de control, y tú eres lo que controla."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b1]
  recall: []
---

:::texto {#b1}
**Esto es un experimento, y el sujeto eres tú.**

Durante 5 días vas a aprender **control**: la ciencia de hacer que algo llegue a donde quieres y se quede ahí, aunque el mundo lo empuje. Es lo que mantiene derecho a un cohete y tibia a tu regadera.

Mientras aprendes, la app mide qué lees, qué predices, qué recuerdas días después y cómo resuelves. Todo se queda en tu iPhone.

Primero, 8 preguntas **sin calificación**. Si no sabes, toca **«No lo sé»**: cuando es verdad, es la respuesta más útil.
:::

:::item {#b2}
concepto: lazo-cerrado
nivel: aplicar
retro: no
pregunta: "Un horno se apaga cuando su termómetro marca 180 °C. Una tostadora se apaga a los 2 minutos. Una mañana la cocina amanece helada. ¿Cuál hace mejor su trabajo?"
opciones: ["El horno: mide y corrige", "La tostadora: el tiempo no depende del frío", "Los dos igual: ambos tienen un límite", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::item {#b3}
concepto: signo-retro
nivel: recordar
retro: no
pregunta: "Acercas un micrófono a su bocina y aparece un chillido que crece. Eso es retroalimentación…"
opciones: ["Positiva: el sonido se refuerza a sí mismo", "Negativa: el sistema se corrige solo", "No es retroalimentación: es ruido de la bocina", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::item {#b4}
concepto: oscilacion-retardo
nivel: deducir
retro: no
pregunta: "Tu bocina bluetooth tarda 2 segundos en responder a cada toque del volumen. Suena bajito, das 5 toques rápidos hacia arriba; sigue bajito, das 5 más. Lo más probable es que…"
opciones: ["Termine demasiado fuerte y tengas que bajarle: oscila", "Llegue justo al volumen que querías", "Nunca suba", "No lo sé"]
correcta: 0
clases: [correcta, concepto, signo, no_se]
:::

:::item {#b5}
concepto: error-estable
nivel: deducir
retro: no
pregunta: "Un control de crucero pisa el acelerador en proporción a lo que le falta para llegar a 100 km/h. En una subida larga, el auto…"
opciones: ["Se queda un poco abajo de 100", "Llega exacto a 100", "Se pasa de 100", "No lo sé"]
correcta: 0
clases: [correcta, concepto, signo, no_se]
:::

:::item {#b6}
concepto: accion-integral
nivel: deducir
retro: no
pregunta: "Para que ese error desaparezca, el controlador tendría que tomar en cuenta…"
opciones: ["El error acumulado en el tiempo", "Qué tan rápido cambia el error", "Solo el error de este instante, con más fuerza", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::item {#b7}
concepto: accion-derivativa
nivel: recordar
retro: no
pregunta: "¿Qué parte de un controlador «frena antes de llegar», mirando qué tan rápido te acercas al objetivo?"
opciones: ["La derivativa", "La integral", "La proporcional", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::item {#b8}
concepto: sobreimpulso
nivel: recordar
retro: no
pregunta: "En la gráfica de cómo responde un sistema, el «sobreimpulso» es…"
opciones: ["Cuánto se pasa del objetivo antes de asentarse", "Cuánto tarda en llegar al objetivo", "El error que queda al final", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::item {#b9}
concepto: inestabilidad
nivel: deducir
retro: no
pregunta: "Balancear una escoba parada en la palma de tu mano es difícil porque…"
opciones: ["Es inestable: cualquier inclinación crece sola si no corriges", "Es estable, pero lenta en responder", "La escoba pesa demasiado para tu mano", "No lo sé"]
correcta: 0
clases: [correcta, par_cruzado, concepto, no_se]
:::

:::texto {#b10 cond="base:si"}
**1788.** Las máquinas de vapor mueven fábricas enteras, pero tienen un defecto: si la carga baja, aceleran sin control; si sube, se ahogan. Alguien tiene que estar junto a la válvula todo el día, abriendo y cerrando a mano.

James Watt adapta un aparato que ya se usaba en los molinos de viento para que la máquina se vigile sola.
:::

:::texto {#b11 cond="base:si"}
El aparato es el **regulador centrífugo**: dos bolas de metal que giran con la máquina.

- Si la máquina acelera, las bolas giran más rápido y, por la fuerza centrífuga, **suben**.
- Al subir, un juego de palancas **cierra** un poco la válvula de vapor.
- Con menos vapor la máquina frena; las bolas bajan y la válvula se abre otra vez.

Nadie decide nada. La velocidad misma mueve la válvula que corrige la velocidad: la máquina se mide a sí misma y actúa sobre lo que midió.
:::

:::texto {#b12 cond="base:si"}
Pero había un problema raro. Algunas máquinas con regulador no se quedaban quietas: su velocidad subía y bajaba sin parar, como si buscaran algo. Los ingenieros lo llamaban *hunting*: «cazar».

Mejorar las piezas a veces lo empeoraba. Un regulador más sensible, que reaccionaba con más fuerza, oscilaba más, no menos. Nadie entendía por qué.

En 1868, James Clerk Maxwell —el de las ecuaciones del electromagnetismo que usas en Campos y Ondas— publicó un artículo corto, *On Governors*. Escribió las ecuaciones del regulador y mostró que la estabilidad dependía de cómo se combinaban la fuerza de la corrección, la inercia y la fricción del mecanismo. Si corriges con demasiada fuerza para lo que tarda el sistema en responder, la corrección llega tarde y te pasas del otro lado.

Ese artículo suele contarse como el nacimiento de la teoría de control. Lo que vas a aprender estos días es, en el fondo, la respuesta a la pregunta de Maxwell.
:::
