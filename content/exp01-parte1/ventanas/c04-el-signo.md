---
id: c04
curso: control
fase: F1
orden: 4
tipo: leccion
titulo: "El signo que lo cambia todo"
area: ingenieria
conceptos: [signo-retro, saturacion]
prerequisitos: [c03]
dificultad: 2
tiempo_esperado_seg: 300
cond: {mod: D}
objetivo: "Distinguir retroalimentación negativa (estabiliza) de positiva (amplifica) en sistemas reales."
sigue: "Ya sabes leer lazos. Pruébalo con sistemas que nunca has visto."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2]
  recall:
    - id: c04r1
      concepto: signo-retro
      fuente: b2
      nivel: recordar
      pregunta: "¿Qué hace la retroalimentación negativa con un cambio?"
      opciones: ["Se le opone: la acción va en contra del cambio", "Lo refuerza: la acción va a favor del cambio", "Lo ignora hasta que es grande"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "Negativa = se opone (estabiliza). Positiva = refuerza (amplifica)."
    - id: c04r2
      concepto: signo-retro
      fuente: b3
      nivel: recordar
      pregunta: "¿Qué hace el ingeniero de sonido para quitar el chillido?"
      opciones: ["Baja la ganancia o aleja el micrófono", "Sube el volumen general para taparlo", "Cambia de canción"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "Rompe el lazo o hace que cada vuelta sume menos de lo que se pierde."
    - id: c04r3
      concepto: saturacion
      fuente: b4
      nivel: deducir
      pregunta: "Un rumor en WhatsApp: cada persona que lo cree lo reenvía a varias. ¿Qué lo frena tarde o temprano?"
      opciones: ["Un límite: se acaba la gente que no lo ha visto o que lo cree", "La retroalimentación negativa del propio rumor", "Nada: crece para siempre"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "La positiva crece hasta chocar con un límite: eso es saturación."
---

:::prediccion {#b1}
momento: antes
concepto: signo-retro
nivel: deducir
pregunta: "Un termostato enciende la calefacción cuando hace frío. Alguien lo cablea al revés: ahora la enciende cuando hace calor. ¿Qué pasa con la temperatura?"
opciones: ["Se dispara: cada vez hace más calor", "Se queda igual, solo que más lenta", "Oscila un poco y luego se estabiliza"]
correcta: 0
clases: [correcta, concepto, par_cruzado]
explica: "Con el signo al revés, la acción refuerza el cambio en vez de oponerse a él."
:::

:::diagrama {#b2 pasos=4 cond="mod:D"}
<svg viewBox="0 0 360 380" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor" stroke="none"/></marker></defs>
<g id="p1">
<g fill="currentColor" stroke="none"><text x="14" y="22" font-size="12" letter-spacing="1.5" font-weight="700">NEGATIVA ( − )</text><text x="14" y="40" font-size="13">la acción se opone al cambio</text>
<text x="14" y="76" font-size="13">hace frío</text><text x="118" y="76" font-size="13">enciende</text><text x="118" y="156" font-size="13">calienta</text><text x="14" y="156" font-size="13">menos frío</text></g>
<line x1="80" y1="71" x2="112" y2="71" marker-end="url(#f)"/>
<line x1="150" y1="84" x2="150" y2="138" marker-end="url(#f)"/>
<line x1="112" y1="151" x2="90" y2="151" marker-end="url(#f)"/>
<line x1="44" y1="138" x2="44" y2="84" marker-end="url(#f)"/>
</g>
<g id="p2">
<polyline points="206,56 206,160 348,160" stroke-width="1.5"/>
<line x1="206" y1="104" x2="348" y2="104" stroke-width="1.2" stroke-dasharray="5 4"/>
<path class="ac" stroke-width="2.5" d="M206 150C228 62 244 64 256 112C266 136 278 122 290 105C302 92 316 106 348 104"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="262" y="182">se calma</text></g>
</g>
<g id="p3">
<g fill="currentColor" stroke="none"><text x="14" y="214" font-size="12" letter-spacing="1.5" font-weight="700">POSITIVA ( + )</text><text x="14" y="232" font-size="13">el cambio se refuerza</text>
<text x="14" y="268" font-size="13">sonido</text><text x="112" y="268" font-size="13">micrófono</text><text x="112" y="348" font-size="13">bocina</text><text x="14" y="348" font-size="13">más sonido</text></g>
<line x1="66" y1="263" x2="106" y2="263" marker-end="url(#f)"/>
<line x1="150" y1="276" x2="150" y2="330" marker-end="url(#f)"/>
<line x1="106" y1="343" x2="92" y2="343" marker-end="url(#f)"/>
<line x1="44" y1="330" x2="44" y2="276" marker-end="url(#f)"/>
</g>
<g id="p4">
<polyline points="206,248 206,352 348,352" stroke-width="1.5"/>
<path class="ac" stroke-width="2.5" d="M206 346C266 344 302 330 344 256"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="282" y="374">chillido</text></g>
</g>
</svg>
:::

:::audio {#b3 cond="mod:A"}
src: audio/c04-acople.mp3
transcripcion: "Prueba de sonido. La cantante camina hacia el frente del escenario y pasa junto a la bocina. Primero se oye un zumbido leve. En menos de un segundo, el zumbido se vuelve un chillido que perfora los oídos. Pasó esto: el micrófono capta el sonido de la bocina, el amplificador lo hace más fuerte, la bocina lo devuelve más fuerte todavía, y el micrófono lo vuelve a captar. Cada vuelta del lazo suma volumen. Desde la consola, el ingeniero de sonido no le pide a nadie que cante más bajo: baja la ganancia de ese canal, o le pide a la cantante que se aleje. Rompe el lazo, o hace que cada vuelta sume menos de lo que se pierde. El chillido desaparece."
:::

:::texto {#b4}
**La positiva no siempre es mala.** El interés compuesto: más dinero, más intereses, más dinero. Un video viral: más vistas, más recomendaciones, más vistas. Una corrida bancaria: más gente retira, más miedo, más gente retira.

La negativa **estabiliza**; la positiva **amplifica**. Y casi siempre hay un límite que detiene a la positiva: el amplificador llega a su máximo, el público interesado se acaba, el banco se queda sin efectivo. A eso se le llama **saturación**, y vas a pelearte con ella en el laboratorio del cohete.
:::

:::problema {#b5}
concepto: signo-retro
nivel: aplicar
enunciado: "Clasifica como negativa o positiva: (a) tu pupila se cierra con la luz fuerte; (b) más deuda → más intereses → más deuda; (c) el flotador del tinaco cierra la llave cuando sube el agua."
pistas: ["En cada caso pregúntate: la reacción, ¿se opone al cambio o lo empuja más?"]
solucion: "(a) Negativa: entra menos luz justo cuando hay más luz. (b) Positiva: la deuda alimenta su propio crecimiento. (c) Negativa: más agua cierra la entrada de agua."
autocalificar: {escala: 3}
:::
