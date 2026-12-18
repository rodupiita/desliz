---
id: c01
curso: control
fase: F1
orden: 1
tipo: leccion
titulo: "Eres la planta"
area: ingenieria
conceptos: [medir-y-ajustar, elementos-del-lazo]
prerequisitos: [c00]
dificultad: 1
tiempo_esperado_seg: 240
cond: {mod: D}
objetivo: "Nombrar las piezas de un lazo de control en un sistema que usas todos los días."
sigue: "Ya viste el lazo. Ahora: por qué la regadera te quema aunque tú seas el controlador."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2]
  recall:
    - id: c01r1
      concepto: elementos-del-lazo
      fuente: b2
      nivel: recordar
      pregunta: "En el lazo de TikTok, ¿qué papel juegas tú?"
      opciones: ["La planta: lo que se intenta controlar", "El sensor: lo que mide", "El controlador: lo que decide"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Eres lo que el sistema intenta mover. Tu comportamiento es lo que mide el sensor; el algoritmo es el que decide."
    - id: c01r2
      concepto: elementos-del-lazo
      fuente: b2
      nivel: recordar
      pregunta: "¿Cuál es el sensor de TikTok?"
      opciones: ["Lo que haces: cuánto ves, si terminas, si repites", "El siguiente video que te muestra", "El algoritmo de recomendación"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "El siguiente video es el actuador: la acción. El algoritmo es el controlador."
    - id: c01r3
      concepto: medir-y-ajustar
      fuente: b3
      nivel: deducir
      pregunta: "Un termostato no sabe física ni por qué se enfría el cuarto. ¿Puede mantenerlo a 22 °C?"
      opciones: ["Sí: le basta medir y corregir", "No: necesita un modelo del cuarto", "Solo si el cuarto nunca cambia"]
      correcta: 0
      clases: [correcta, concepto, concepto]
      explica: "Un lazo cerrado no necesita entender la causa del error: le basta medirlo y corregirlo a tiempo."
---

:::prediccion {#b1}
momento: antes
concepto: medir-y-ajustar
nivel: deducir
pregunta: "TikTok te mostró 3 videos de perros y en los 3 te saliste antes de 1 segundo. ¿Qué hará con el siguiente?"
opciones: ["Te mostrará menos perros", "Te mostrará más perros, para insistir", "Nada: no nota cuánto ves"]
correcta: 0
clases: [correcta, signo, concepto]
explica: "Midió algo (te saliste rápido), lo comparó con lo que quiere (que te quedes) y corrigió. Eso es un lazo de control."
:::

:::diagrama {#b2 pasos=6 cond="mod:D"}
<svg viewBox="0 0 360 400" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor" stroke="none"/></marker></defs>
<g id="p1">
<rect x="30" y="14" width="170" height="46"/>
<g fill="currentColor" stroke="none"><text x="42" y="32" font-size="11" letter-spacing="1.5">OBJETIVO</text><text x="42" y="51" font-size="15">que te quedes</text></g>
<line x1="115" y1="60" x2="115" y2="82" marker-end="url(#f)"/>
</g>
<g id="p2">
<circle cx="115" cy="98" r="14"/>
<line x1="115" y1="112" x2="115" y2="134" marker-end="url(#f)"/>
<rect x="30" y="136" width="170" height="46"/>
<g fill="currentColor" stroke="none"><text x="124" y="127" font-size="12">error</text><text x="42" y="154" font-size="11" letter-spacing="1.5">CONTROLADOR</text><text x="42" y="173" font-size="15">el algoritmo</text></g>
</g>
<g id="p3">
<line x1="115" y1="182" x2="115" y2="216" marker-end="url(#f)"/>
<rect x="30" y="218" width="170" height="46"/>
<g fill="currentColor" stroke="none"><text x="42" y="236" font-size="11" letter-spacing="1.5">ACTUADOR</text><text x="42" y="255" font-size="15">el siguiente video</text></g>
</g>
<g id="p4">
<line x1="115" y1="264" x2="115" y2="298" marker-end="url(#f)"/>
<rect x="30" y="300" width="170" height="48" class="ac" stroke-width="3"/>
<g fill="currentColor" stroke="none"><text x="42" y="318" font-size="11" letter-spacing="1.5">PLANTA</text><text x="42" y="339" font-size="18" font-weight="700" class="acf">tú</text></g>
</g>
<g id="p5">
<polyline points="200,324 288,324 288,282" marker-end="url(#f)"/>
<rect x="232" y="214" width="116" height="66"/>
<g fill="currentColor" stroke="none"><text x="242" y="232" font-size="11" letter-spacing="1.5">SENSOR</text><text x="242" y="251" font-size="13">cuánto ves,</text><text x="242" y="269" font-size="13">si terminas</text></g>
<polyline points="288,214 288,98 131,98" marker-end="url(#f)"/>
<g fill="currentColor" stroke="none"><text x="136" y="90" font-size="17" font-weight="700">−</text><text x="196" y="90" font-size="12">lo que hiciste</text></g>
</g>
<g id="p6" class="t">
<polyline points="12,372 12,324 28,324" marker-end="url(#f)"/>
<g fill="currentColor" stroke="none"><text x="22" y="386" font-size="13">perturbaciones: sueño, notificaciones</text></g>
</g>
</svg>
:::

:::texto {#b3}
**No necesita entenderte.** TikTok no necesita saber *por qué* te gusta algo. Le basta medir lo que haces, compararlo con lo que quiere y corregir, miles de veces al día.

Eso es lo poderoso del control: puedes dominar un sistema que no entiendes por completo, si lo mides rápido y corriges bien.
:::

:::texto {#b4}
**El mismo lazo, otro objetivo.** En el lazo de TikTok el objetivo no es tuyo: es que te quedes. Desliz usa la misma arquitectura —mide, compara, corrige— con otro objetivo: que aprendas.

La diferencia entre las dos apps no está en el mecanismo. Está en qué mide el sensor y qué cuenta como «error». Cambia el objetivo y el mismo lazo produce otra persona.

Esta semana vas a aprender a diseñar lazos. Empieza por reconocerlos: están en todo lo que se mantiene estable sin que nadie lo vigile.
:::

:::producir {#b5}
concepto: elementos-del-lazo
consigna: "Elige algo que uses a diario y nombra su lazo en una línea: objetivo → sensor → controlador → actuador → planta. Puedes dictarlo con el micrófono del teclado."
criterios: [objetivo, sensor, controlador, actuador, planta]
:::
