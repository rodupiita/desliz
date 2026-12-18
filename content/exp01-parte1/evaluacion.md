# EXP-01 · Lazo cerrado: cómo aprende Rod

Protocolo de evaluación. Preregistrado el 17 de diciembre de 2026, antes de ver un solo dato.

## 1. Qué es esto

Un experimento con dos objetivos a la vez:

1. **Aprender control** hasta un dominio que se puede comprobar: diagnosticar cualquier sistema como un lazo, predecir qué hará un controlador P, PI o PID y sintonizar uno hasta cumplir una especificación.
2. **Medir cómo aprendes.** Tu reporte «Cómo aprende Rod» hace afirmaciones sobre ti. Aquí se vuelven hipótesis y se ponen a prueba con tus datos.

*Preregistrar* es escribir antes qué se va a medir y qué decisión se toma con cada resultado. Así ni tú ni yo podemos acomodar los datos después.

## 2. Por qué control

- Es el motor de las ideas grandes: sin control no vuela un cohete ni se maneja solo un auto.
- Es de tu carrera: su idioma formal es la transformada de Laplace que ves en clase, y su física son los osciladores amortiguados de Oscilaciones y Ondas.
- Se transfiere: Banxico, tu pupila, tus hábitos y Desliz mismo son lazos de control.
- Permite medir todo el espectro: intuición (la regadera), imagen (curvas), formalismo (sumas y código) y ejecución (sintonizar en un laboratorio).

## 3. Calendario

| Día | Fase | Ventanas | Qué pasa | Min aprox. |
| --- | --- | --- | --- | --- |
| 1 | F0 · Antes de empezar | c00 | Prueba previa (8 preguntas) y lectura base | 7 |
| 1 | F1 · Ver el lazo | c01–c05 | Lazo, retardo, abierto y cerrado, signo, diagnóstico | 30 |
| 2 | F2 · Las tres ideas del PID | c06–c11 | P, error estable, I, D, PID a mano, Laboratorio 1 | 40 |
| 3 | F3 · Estabilidad y el cohete | c12–c17 | Parte 2 | 40 |
| 4 | F4 · Transferir y diseñar | c18–c21 | Parte 2 | 35 |
| 5 | EX · Examen de dominio | c22 | Prueba posterior y Laboratorio 3 con reloj | 25 |
| 8 | RT3 · Repaso a 3 días | c23 | Variantes de la prueba posterior | 10 |
| 12 | RT7 · Repaso a 7 días | c24 | Otras variantes | 10 |

Cada día, al abrir, salen primero hasta 3 repasos programados. Cada fase se abre en su día; puedes adelantarla con «Abrir ya», pero queda registrado y rompe el espaciado. Al terminar la fase del día, el feed te lo dice y puedes seguir con otro contenido, que no cuenta para el experimento.

**Tres reglas para ti:**

1. Responde por instinto y usa «No lo sé» cuando sea verdad.
2. No busques las respuestas en internet ni le preguntes a una IA durante el experimento: contamina justo lo que medimos.
3. Si algo te aburre, márcalo con 😴. Aburrirte también es un dato.

## 4. Hipótesis preregistradas

### Confirmatorias: cada una tiene una regla de decisión

| H | Lo que afirma tu reporte | Medida | Regla de decisión |
| --- | --- | --- | --- |
| H1 · Imagen | «Necesitas lo físico y literal, con imagen» | Acierto en el primer repaso hecho ≥ 20 h después, según la modalidad del bloque que enseñó: D (diagrama), T (texto), TD (ambos) | P(D > T) ≥ 0.80 → los lotes enseñan primero con diagrama. ≤ 0.20 → con texto. En medio → se mantiene la mezcla |
| H2 · Lectura | «Leer mucho te cansa» | Palabras por segundo y % de bloques leídos completos, por longitud: corto ≤ 60, medio 61–110, largo > 110 palabras | Si en los largos completas < 70 % o tu velocidad cae > 30 % contra los cortos → tope de 100 palabras por bloque |
| H3 · Sostener | «Arrancas fuerte y te cuesta sostener» | Acierto y velocidad por minuto de sesión (0–15, 15–30, > 30) y por día | Si el acierto después del minuto 30 cae ≥ 15 puntos contra los primeros 15 → la app propone una pausa a los 25 min |
| H4 · Pares cruzados | «Tus errores suelen ser dos cosas parecidas cruzadas» | % de tus errores que caen en la opción marcada *par_cruzado*, contra lo esperado al azar | P(tasa > azar) ≥ 0.90 → cada lote incluye cartas de contraste explícito (P contra D, sensor contra actuador…) |

### Descriptivas: se reportan con su n

| H | Lo que afirma tu reporte o tus notas | Medida |
| --- | --- | --- |
| H5 · Intuición o esfuerzo | — | Mapa de cuadrantes por concepto (sección 9) |
| H6 · Deducir es dominar | «Cuando derivas el caso vecino, el tema está aprendido» | Acierto en ítems de nivel *deducir*, por fase |
| H7 · Guía que se suelta | «Asesoría al inicio y luego menos» | Pistas usadas por problema, por fase |
| H8 · La respuesta fácil | «Si te da la respuesta fácil, la vas a tomar» | % de problemas en que abriste la solución sin marcar un intento; % de «producir» saltados |
| H9 · Calibración | «A veces crees entender y lo entendiste mal» | Acierto por nivel de confianza: adiviné / creo / seguro |
| H10 · Cómo ejecutas | — | En los laboratorios: intentos hasta cumplir, % de cambios de una sola perilla, tamaño de los saltos, pistas; y lo que dijiste que hiciste (c11) contra lo que hiciste |

### Exploratorias: n chico, solo dan pistas

| H | Idea | Medida |
| --- | --- | --- |
| H11 · Teoría primero | Tu reporte pide teoría antes de práctica | Explicación primero (c06, c09) contra problema primero (c07, c08); 4 más en la parte 2 |
| H12 · Presión | «Rindes con fecha límite» | Problemas con reloj contra sin reloj (c05) y el laboratorio del examen |
| H13 · La curva de mejora | Sueltas algo cuando su mejora se aplana | Minutos por día y 😴 contra la mejora reciente de acierto |
| H14 · Hora y energía | — | Acierto y lectura por franja y por energía declarada |

## 5. Cómo está armado para no engañarnos

**Modalidad de la explicación central**, asignada de antemano y balanceada por dificultad (1–5):

| D · diagrama | T · texto | TD · ambos |
| --- | --- | --- |
| c01 (1), c04 (2), c08 (4) | c03 (1), c06 (2), c09 (4) | c02 (2), c07 (4), c10 (5) |

La parte 2 agrega ventanas hasta tener al menos 10 ítems de repaso por modalidad. En una ventana D la idea central solo está en el diagrama; en una T no hay diagramas.

**Ítems etiquetados.** Cada ítem de repaso lleva su *fuente* (el bloque que lo enseñó), su *nivel* (recordar, aplicar, deducir) y la *clase* de cada distractor (par cruzado, concepto, signo). La app baraja las opciones al mostrarlas; «No lo sé» siempre va al final.

**Pruebas espejo.** La prueba previa (c00) no da retroalimentación. La posterior y los repasos a 3 y 7 días usan variantes: la misma idea con otra superficie.

**Predicciones antes de enseñar.** Ocho en la parte 1, más una después de enseñar (c07). Miden intuición, no conocimiento.

**Reloj.** c05 b2 y b4 tienen 90 s; b3 y b5, no. El laboratorio del examen tiene 6 min.

**Lo que no se prueba.** La disección (ver el todo primero) y las analogías cotidianas: el material las usa siempre porque tu reporte las respalda con hechos, y no hay grupo de comparación.

## 6. Qué mide la app en cada bloque

| Bloque | Qué se registra |
| --- | --- |
| texto | Tiempo visible, relecturas, palabras por segundo, si lo escuchaste con 🔊 |
| diagrama | Pasos revelados y tiempo por paso |
| audio | % escuchado, pausas, velocidad elegida |
| prediccion e item | Respuesta, clase de error, confianza, tiempo para responder |
| ejemplo | Qué pasos abriste y en qué orden |
| problema | Pistas vistas, autocalificación, si abriste la solución sin intentar, tiempo, reloj |
| producir | Tu texto, su longitud, el tiempo, o si lo saltaste |
| ingles | Respuesta y acierto, o tu autocalificación |
| lab | Cada intento: perillas, métricas, si cumple; pistas; cómo terminó |
| fin de ventana | «¿Cómo se sintió?» fácil / justo / difícil (opcional), 😴, ♥ |

Y en todo: franja horaria, energía declarada, minuto de sesión y día del experimento.

## 7. Reglas de limpieza (fijas)

1. El tiempo de un bloque cuenta solo si está ≥ 60 % visible, la app está en primer plano y hubo un toque o desplazamiento en los últimos 90 s.
2. Un bloque visible < 0.3 s cuenta como saltado, no como lectura.
3. Un bloque con más de 10 veces su tiempo esperado se marca atípico y no entra a la velocidad.
4. La velocidad se resume con la mediana, no con el promedio.
5. En H1 solo cuenta el primer repaso de cada ítem hecho ≥ 20 h después de ver su fuente.
6. «No lo sé» cuenta como incorrecto en la ganancia y queda fuera de la calibración.
7. Una ventana vista < 50 % no programa repasos.
8. El contenido fuera del experimento no entra al análisis.

## 8. Cómo se analiza

- **Aciertos:** distribución Beta con previa Beta(1, 1). Se compara con 4 000 muestras y se reporta P(A > B) junto con n.
- **Velocidades:** mediana con intervalo bootstrap de 1 000 remuestreos.
- **Mínimo:** n ≥ 8 por celda para hablar de tendencia. Con menos, el resultado se reporta como «insuficiente».
- **Ganancia normalizada:** g = (post − pre) ÷ (100 − pre), con los porcentajes de la prueba previa y la posterior.
- **Estrategia en laboratorios:** un intento cuenta como «una perilla» si solo cambió un parámetro respecto al anterior.

## 9. Mapa de cuadrantes (por concepto)

|  | Lo sentiste fácil | Lo sentiste difícil |
| --- | --- | --- |
| **Lo retuviste** | Intuitivo | Aprendido con esfuerzo |
| **No lo retuviste** | Ilusión de dominio: el más peligroso | Muro |

- **Intuitivo:** predicción previa correcta, con confianza «creo» o «seguro», y repaso a ≥ 1 día correcto.
- **Aprendido con esfuerzo:** predicción previa incorrecta o «No lo sé», y repaso correcto.
- **Ilusión de dominio:** dijiste «fácil» o «seguro», y el repaso salió mal.
- **Muro:** incorrecto antes y después.

## 10. Criterios de dominio

Dominas control si cumples los cuatro:

1. Prueba posterior ≥ 80 %, con los ítems de nivel *deducir* ≥ 70 %.
2. El Laboratorio 3 (sin pistas, 6 min) cumple la especificación.
3. Diagnosticas un sistema nuevo con ≥ 6 de las 7 piezas.
4. Repaso a 7 días ≥ 70 %.

Además se reporta tu ganancia normalizada; g ≥ 0.5 es una ganancia buena.

## 11. Lo que este experimento NO puede concluir

- Es n = 1: describe cómo aprendes **tú**, en este tema y esta semana, no cómo aprende la gente.
- La dificultad de los conceptos no es idéntica entre modalidades. Se balanceó, pero no se elimina.
- Saber que te miden cambia cómo lees (efecto Hawthorne).
- Los primeros días pesan la novedad.
- El orden de las fases es fijo: el paso del tiempo y lo que aprendes van juntos.
- Tus autocalificaciones son tu juicio, no una calificación externa.
- El audio es exploratorio: si falta el MP3 se usa la voz del iPhone, que puede jugar en su contra.

## 12. Qué pasa al terminar

1. Exportas el experimento desde la app (un archivo .json) y me lo subes al chat.
2. Lo analizo con código siguiendo este protocolo y escribo el **Informe de EXP-01**: hipótesis por hipótesis, con HECHO o INFERENCIA y su n.
3. Sale tu **Perfil de aprendizaje v1** y la lista de decisiones que la fábrica aplica a todos los lotes siguientes.
4. Sale tu **acordeón de control**: tus errores reales convertidos en anclas de una línea.
