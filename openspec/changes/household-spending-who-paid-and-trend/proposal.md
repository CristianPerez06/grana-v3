# Quién puso la plata, y si este mes fue peor

## Por qué

La card "Gasto del hogar · neto" de la home de Compartido contesta **en qué se fue**
la plata del mes: el neto del hogar, tu parte, y el desglose por categoría con su
drill. Lo que no contesta es nada sobre **las dos personas que son el único motivo
de que el módulo exista**:

- **Quién puso la plata.** La card dice que el hogar gastó $X y que a vos te tocaban
  $Y, pero no dice cuánto puso cada uno. Y ese dato es el que explica la deuda: si
  te tocaba la mitad y pusiste el 70%, el saldo de la otra card deja de ser un
  número que aparece de la nada.
- **Si este mes fue peor que el anterior.** Un monto suelto no se puede juzgar.
  "$180.000" no es ni mucho ni poco hasta que se lo compara con el mes pasado, que
  es exactamente la cuenta que hace cualquiera en la cabeza al abrir la pantalla.

Las dos preguntas se contestan con datos que la card **ya trae**: los movimientos
compartidos devengados del mes, que incluyen quién pagó cada gasto y quién recibió
cada reintegro.

Hay además un hueco de navegación: el desglose por categoría drillea a los
movimientos de **esa** categoría, pero no hay forma de abrir el mes completo. El
listado de Movimientos todavía no sabe filtrar "solo compartidos" ni recibir un mes
por link, así que el acceso se reserva ahora y se habilita cuando esa página exista.

## Qué cambia

Tres agregados sobre la card que ya está en producción, en web, web responsive y app
nativa. **La card no se rediseña**: su titular, su chip de USD, su parte neta y su
desglose por categoría quedan como están.

1. **"Quién puso la plata"** — una sección nueva, arriba de "En qué gastaron": un
   tramo por miembro del hogar con su monto y su porcentaje. El reparto es **neto**
   (lo que puso menos lo que le reintegraron) para que los tramos sumen exactamente
   el titular de la card, que también es neto.
2. **Comparación con el mes anterior** — una línea bajo el titular: cuánto más o
   menos gastó el hogar que el mes pasado, en porcentaje.
3. **"Ver todos"** — el acceso al mes completo en el encabezado de "En qué gastaron",
   **deshabilitado** y rotulado como pendiente, hasta que Movimientos sepa filtrar
   por hogar.

## Qué NO cambia

- **La card del saldo** ("Entre ustedes") no se toca: su rediseño es un change
  aparte, y es el que carga el riesgo de plata.
- **"Lo que se viene" y "Últimos movimientos"** siguen en la home. Su salida va con
  el change del saldo, que es el que recompone la página.
- **El ojo de privacidad** no llega a Compartido en este change; viaja con el del
  saldo.
- **El listado de Movimientos** no se toca. Este change solo reserva el acceso.
- **Sin migración**: no hay lectura nueva ni columna nueva.
