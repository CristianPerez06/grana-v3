# Recomponer la cabecera de la card "Gasto del hogar"

## Por qué

La card acaba de ganar dos datos nuevos (la comparación con el mes anterior y
quién puso la plata) y, en el QA a ancho de teléfono, la cabecera se partió: el
título compartía fila con el chip de dólares, el chip caía a una fila propia y
quedaba pegado al borde izquierdo, justo arriba de un número en pesos con el que
no tiene nada que ver. Tres piezas se peleaban el mismo renglón.

El problema de fondo no es el ancho: es que las cuatro piezas de la cabecera no
estaban jerarquizadas. El **nombre de la card** no es un dato y no debería
competir con uno. Las **dos cifras** (el neto en pesos y el neto en dólares) son
la misma pregunta en dos monedas y deberían leerse juntas, una debajo de la
otra, como ya lo hace la card principal de Inicio. Y los **dos calificadores**
(cómo se compara con el mes anterior, y de qué se compone el neto) son lectura
secundaria y van al costado.

Además, la comparación ocupaba una frase entera ("20% más que en noviembre")
para decir algo que una flecha dice de un golpe, y el chip de dólares arrastraba
la palabra "neto", que el título ya dice dos renglones más arriba.

## Qué cambia

- **El título queda solo en su fila.** Es el nombre de la card y entra completo
  en una línea; ninguna cifra comparte ese renglón.
- **Las dos cifras se agrupan a la izquierda.** El neto en pesos en grande y,
  debajo, el neto en dólares con la presentación de la card de Inicio: pill de
  moneda y monto, sin palabra que lo califique. Se muestra solo cuando el mes
  tuvo actividad en dólares.
- **Los dos calificadores van a la derecha.** La comparación con el mes anterior
  al costado del titular, en dos renglones (flecha + porcentaje arriba, el mes
  con el que se compara abajo); el bruto y los reintegros debajo de ella.
- **La dirección de la comparación la dice una flecha**, hacia arriba cuando el
  hogar gastó más y hacia abajo cuando gastó menos, en lugar de las palabras
  "más" y "menos". El bloque lleva la frase completa como texto accesible: una
  flecha sola no la lee un lector de pantalla.

En web, web responsive y app nativa.

## Qué NO cambia

- El cálculo. Ni el neto, ni el porcentaje, ni el reparto por persona: esta es
  una recomposición de la cabecera, no un cambio de dominio. `@grana/shared` no
  se toca.
- Las secciones de abajo ("Quién puso la plata", "En qué gastaron") y el acceso
  reservado al listado de Movimientos.
- La franja de deuda, la proyección y la lista de movimientos del mes.
