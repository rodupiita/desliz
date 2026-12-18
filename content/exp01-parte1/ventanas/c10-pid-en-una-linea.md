---
id: c10
curso: control
fase: F2
orden: 10
tipo: leccion
titulo: "PID en una línea"
area: ingenieria
conceptos: [pid]
prerequisitos: [c09]
dificultad: 5
tiempo_esperado_seg: 420
cond: {mod: TD}
objetivo: "Ejecutar a mano el algoritmo PID paso por paso y explicar qué aporta cada término."
sigue: "Basta de papel: toca un calentador de verdad (simulado)."
evaluacion:
  umbral_dominio: 0.8
  señales_clave: [b2a, b2b, b3]
  recall:
    - id: c10r1
      concepto: pid
      fuente: b2a
      nivel: recordar
      pregunta: "En u = Kp·e + Ki·suma + Kd·cambio, ¿qué término sigue creciendo mientras haya error?"
      opciones: ["Ki · suma", "Kd · cambio", "Kp · e"]
      correcta: 0
      clases: [correcta, par_cruzado, concepto]
      explica: "La suma acumula error mientras exista. El cambio depende de la velocidad; Kp·e, del error de ese instante."
    - id: c10r2
      concepto: pid
      fuente: b3
      nivel: aplicar
      pregunta: "En el paso 3 del ejemplo, ¿por qué el término D sale negativo?"
      opciones: ["Porque el error está bajando: D frena", "Porque el error es negativo", "Porque Kd es negativo"]
      correcta: 0
      clases: [correcta, signo, concepto]
      explica: "El error es positivo (1.5) pero bajó de 3 a 1.5: el cambio es negativo y D resta."
    - id: c10r3
      concepto: pid
      fuente: b2a
      nivel: aplicar
      pregunta: "Con e = 2, suma = 5, cambio = −1, Kp = 2, Ki = 0.5 y Kd = 1, ¿cuánto vale u?"
      opciones: ["5.5", "7.5", "8.5"]
      correcta: 0
      clases: [correcta, signo, par_cruzado]
      explica: "2·2 + 0.5·5 + 1·(−1) = 4 + 2.5 − 1 = 5.5. Con el signo del cambio al revés da 7.5; con Ki y Kd cruzados, 8.5."
---

:::prediccion {#b1}
momento: antes
concepto: pid
nivel: deducir
pregunta: "Un controlador con Kp alto, Ki = 0 y Kd = 0 maneja un sistema con retardo y una pérdida constante. ¿Qué esperas?"
opciones: ["Que oscile y además se quede con error al final", "Que llegue exacto y sin oscilar", "Que se quede abajo, sin oscilar y sin error"]
correcta: 0
clases: [correcta, concepto, concepto]
explica: "Kp alto con retardo oscila (regadera). Sin I, la pérdida constante deja error estable. Tiene los dos defectos."
:::

:::texto {#b2a cond="mod:TD"}
**La línea completa.** Cada intervalo Δt, el controlador hace esto:

1. **e** = objetivo − medición
2. **suma** = suma + e · Δt
3. **cambio** = (e − e_anterior) ÷ Δt
4. **u** = Kp · e + Ki · suma + Kd · cambio
5. e_anterior = e

Eso es un PID. Corre igual en la boquilla de una impresora 3D, en un dron y en el control de crucero. Desármalo: el paso 1 compara el sensor con el objetivo; el 2 es la memoria (I); el 3 es la mirada al futuro (D); el 4 junta todo y manda la orden al actuador.
:::

:::diagrama {#b2b pasos=5 cond="mod:TD"}
<svg viewBox="0 0 360 330" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2">
<defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor" stroke="none"/></marker></defs>
<g id="p1">
<circle cx="40" cy="160" r="17"/>
<g fill="currentColor" stroke="none"><text x="34" y="166" font-size="17" font-style="italic">e</text><text x="6" y="116" font-size="12">objetivo</text><text x="6" y="132" font-size="12">− medición</text></g>
</g>
<g id="p2">
<polyline points="57,160 84,160 84,65 106,65" marker-end="url(#f)"/>
<rect x="108" y="40" width="122" height="50"/>
<g fill="currentColor" stroke="none"><text x="120" y="62" font-size="16">× Kp</text><text x="120" y="81" font-size="12">presente</text></g>
</g>
<g id="p3">
<line x1="84" y1="160" x2="106" y2="160" marker-end="url(#f)"/>
<rect x="108" y="135" width="122" height="50"/>
<g fill="currentColor" stroke="none"><text x="120" y="157" font-size="16">Σ × Ki</text><text x="120" y="176" font-size="12">pasado</text></g>
</g>
<g id="p4">
<polyline points="84,160 84,255 106,255" marker-end="url(#f)"/>
<rect x="108" y="230" width="122" height="50"/>
<g fill="currentColor" stroke="none"><text x="120" y="252" font-size="16">Δ/Δt × Kd</text><text x="120" y="271" font-size="12">futuro</text></g>
</g>
<g id="p5">
<circle cx="272" cy="160" r="16" class="ac"/>
<g fill="currentColor" stroke="none"><text x="265" y="166" font-size="18">+</text></g>
<polyline points="230,65 272,65 272,142" marker-end="url(#f)"/>
<line x1="230" y1="160" x2="254" y2="160" marker-end="url(#f)"/>
<polyline points="230,255 272,255 272,178" marker-end="url(#f)"/>
<line x1="288" y1="160" x2="344" y2="160" marker-end="url(#f)"/>
<g fill="currentColor" stroke="none"><text x="304" y="150" font-size="16" font-style="italic">u</text><text x="284" y="192" font-size="11">al actuador</text></g>
<polyline class="t" points="350,160 350,306 40,306 40,179" marker-end="url(#f)"/>
<g fill="currentColor" stroke="none" class="t"><text x="60" y="324" font-size="12">la planta responde y se mide otra vez</text></g>
</g>
</svg>
:::

:::ejemplo {#b3}
enunciado: "Kp = 2, Ki = 0.5, Kd = 1, Δt = 1, objetivo = 10. Las mediciones llegan así: 6, 7 y 8.5."
pasos: ["Paso 1 (medición 6): e = 4. suma = 4. cambio = 0, porque aún no hay e anterior. u = 2·4 + 0.5·4 + 1·0 = 10.", "Paso 2 (medición 7): e = 3. suma = 7. cambio = 3 − 4 = −1. u = 6 + 3.5 − 1 = 8.5.", "Paso 3 (medición 8.5): e = 1.5. suma = 8.5. cambio = −1.5. u = 3 + 4.25 − 1.5 = 5.75. Fíjate: P baja, I sube y D frena."]
:::

:::problema {#b4}
concepto: pid
nivel: aplicar
enunciado: "Paso 4: la medición es 9.6. Calcula u con los mismos Kp, Ki y Kd."
pistas: ["e = 10 − 9.6 = 0.4.", "suma = 8.5 + 0.4 = 8.9. cambio = 0.4 − 1.5 = −1.1."]
solucion: "u = 2·0.4 + 0.5·8.9 + 1·(−1.1) = 0.8 + 4.45 − 1.1 = 4.15. Cerca del objetivo, casi todo el empuje viene de la I: es la memoria la que sostiene al sistema."
autocalificar: tres
:::

:::producir {#b5}
concepto: pid
consigna: "Explícale el PID a alguien que no sabe nada, en 3 líneas y con una analogía tuya (que no sea la del resorte)."
criterios: ["P: el tamaño del error ahora", "I: lo acumulado, el pasado", "D: qué tan rápido cambia, el futuro"]
:::

:::ingles {#b6}
concepto: en-vocab-control
modo: escribir
enunciado: "Traduce al inglés: «El controlador calcula el error en cada intervalo de muestreo.»"
modelo: "The controller computes the error at every sampling interval."
explica: "sampling interval = intervalo de muestreo. «computes» o «calculates» valen igual; «at each» también."
:::
