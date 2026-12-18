---
id: c08
curso: control
fase: F2
orden: 8
tipo: leccion
titulo: "I: la memoria del error"
area: ingenieria
conceptos: [accion-integral, sobreimpulso, windup]
prerequisitos: [c07]
dificultad: 4
tiempo_esperado_seg: 330
cond: {mod: D, orden: P}
objetivo: "Explicar por qué la acción integral elimina el error estable y cuál es su precio."
sigue: "La I se pasa porque mira al pasado. Falta algo que mire hacia adelante."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b1, b2]
  recall:
    - id: c08r1
      concepto: accion-integral
      fuente: b2
      nivel: recordar
      pregunta: "¿Qué «recuerda» la acción integral?"
      opciones: ["El error acumulado en el tiempo", "Qué tan rápido cambia el error", "Solo el error de este instante"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "I suma el error en el tiempo. La velocidad de cambio es cosa de D; el error del instante, de P."
    - id: c08r2
      concepto: accion-integral
      fuente: b2
      nivel: deducir
      pregunta: "Con acción integral, ¿por qué el sistema solo puede quedarse quieto con error = 0?"
      opciones: ["Porque con cualquier otro error la suma seguiría cambiando la potencia", "Porque Ki siempre es muy grande", "Porque el sensor se recalibra solo"]
      correcta: 0
      clases: [correcta, concepto, concepto]
      explica: "Si el error no es cero, la suma crece o baja; la potencia cambia y el sistema se mueve. El único reposo es error = 0."
    - id: c08r3
      concepto: sobreimpulso
      fuente: b3
      nivel: recordar
      pregunta: "Efecto secundario típico de agregar mucha I:"
      opciones: ["Sobreimpulso: se pasa del objetivo", "Error estable", "Respuesta instantánea"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "La I elimina el error estable, pero su memoria empuja de más al llegar."
---

:::problema {#b1 cond="orden:P"}
concepto: accion-integral
nivel: deducir
enunciado: "Tu calentador con P se queda en 19 °C. **Inventa** algo que agregarle para que no se conforme con ningún error, por pequeño que sea. Escríbelo o piénsalo en una línea antes de ver la solución."
pistas: ["¿Qué tendría que pasar con la potencia mientras el error exista, aunque sea chiquito?", "Algo que crezca y crezca mientras haya error… como una deuda que acumula intereses mientras no la pagas."]
solucion: "Sumar el error a lo largo del tiempo y empujar en proporción a esa suma. Mientras haya error, la suma crece y la potencia aumenta. Eso es la **acción integral (I)**."
autocalificar: tres
:::

:::diagrama {#b2 pasos=4 cond="mod:D"}
<svg viewBox="0 0 360 430" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<g id="p1">
<g fill="currentColor" stroke="none"><text x="20" y="18" font-size="12" letter-spacing="1.2">ERROR EN CADA INSTANTE</text></g>
<line x1="40" y1="104" x2="340" y2="104" stroke-width="1.5"/>
<g fill="currentColor" stroke="none" fill-opacity="0.75"><rect x="46" y="34" width="14" height="70"/><rect x="70" y="54" width="14" height="50"/><rect x="94" y="68" width="14" height="36"/><rect x="118" y="78" width="14" height="26"/><rect x="142" y="85" width="14" height="19"/><rect x="166" y="91" width="14" height="13"/><rect x="190" y="95" width="14" height="9"/><rect x="214" y="97" width="14" height="7"/><rect x="238" y="99" width="14" height="5"/><rect x="262" y="101" width="14" height="3"/><rect x="286" y="102" width="14" height="2"/><rect x="310" y="103" width="14" height="1"/></g>
</g>
<g id="p2">
<g fill="currentColor" stroke="none"><text x="20" y="140" font-size="12" letter-spacing="1.2">SUMA DEL ERROR = MEMORIA</text></g>
<line x1="40" y1="230" x2="340" y2="230" stroke-width="1.5"/>
<polyline class="ac" stroke-width="2.5" points="46,230 46,208 70,208 70,193 94,193 94,181 118,181 118,173 142,173 142,168 166,168 166,163 190,163 190,161 214,161 214,158 238,158 238,157 262,157 262,156 286,156 286,155 340,155"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="236" y="178">deja de crecer</text></g>
</g>
<g id="p3">
<g fill="currentColor" stroke="none"><text x="20" y="266" font-size="12" letter-spacing="1.2">TEMPERATURA</text></g>
<line x1="40" y1="290" x2="340" y2="290" stroke-width="1.5" stroke-dasharray="6 5"/>
<path stroke-width="2.5" d="M40 352C100 302 140 282 180 286C220 291 260 290 340 290"/>
<g fill="currentColor" stroke="none" font-size="12"><text x="292" y="282">22 °C</text></g>
</g>
<g id="p4">
<g fill="currentColor" stroke="none"><text x="20" y="386" font-size="14" font-weight="700">¿Dónde puede quedarse quieto?</text><text x="20" y="406" font-size="14">Solo donde el error es 0. Si no, la suma</text><text x="20" y="424" font-size="14">seguiría cambiando y movería la potencia.</text></g>
</g>
</svg>
:::

:::texto {#b3}
**El precio de tener memoria.** La integral recuerda todo el error pasado. Cuando por fin llegas al objetivo, la suma sigue grande y sigue empujando: te pasas. Ese «pasarse» se llama **sobreimpulso** (*overshoot*), y es el efecto secundario típico de la I.

Hay un caso peor: si el actuador ya está al máximo y el error sigue, la suma crece sin que sirva de nada. Cuando por fin llegas, hay que «pagar» toda esa deuda acumulada y el sistema se pasa muchísimo. A eso se le llama **windup**. Lo vas a provocar en el laboratorio del cohete.
:::

:::ingles {#b4}
concepto: en-vocab-control
modo: elegir
enunciado: "Complete: «The integral term removes the ___ error, but it can cause ___.»"
opciones: ["steady-state / overshoot", "overshoot / steady-state", "rise / settling"]
correcta: 0
clases: [correcta, par_cruzado, concepto]
explica: "steady-state error = error estable. overshoot = sobreimpulso."
:::

:::producir {#b5}
concepto: accion-integral
consigna: "Explica con tus palabras por qué la acción integral obliga a que el error final sea cero. Dictalo, si quieres, como si se lo explicaras a alguien."
criterios: ["la suma crece mientras haya error", "si la suma cambia, la potencia cambia", "solo se detiene con error cero"]
:::
