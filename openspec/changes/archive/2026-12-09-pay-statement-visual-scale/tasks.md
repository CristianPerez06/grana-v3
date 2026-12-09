## 1. Web

- [x] 1.1 Escala de escritorio (`sm:`) para etiquetas, ayudas, campos de monto, chips, cuentas, montos a pagar, fechas y tarjetas; el celular queda igual
- [x] 1.2 Selector de dólares chico en el celular y normal desde `sm`
- [x] 1.3 Fila de sellos en dos renglones: etiqueta y monto, y sugerencias debajo a la derecha
- [x] 1.4 Fecha del pago: los controles bajan de línea en un teléfono angosto

## 2. Nativo

- [x] 2.1 Sugerencias de sellos alineadas a la derecha y que bajan de línea, en vez de un carrusel horizontal
- [x] 2.2 Fecha del pago: los controles bajan de línea en un teléfono angosto

## 3. Cuenta de débito

- [x] 3.1 Sacar la palabra «disponible» junto al saldo, en web y en la app (y su texto en los catálogos)

## 4. Menos alto

- [x] 4.1 Una sola tarjeta, con «Ciclo en curso» al final tras una línea, y sin el título «Datos del pago» (web y app)
- [x] 4.2 «Pagás desde» como único título de las cuentas; avisos de saldo negativo debajo, a todo el ancho (web y app)
- [x] 4.3 Sellos: dos sugerencias + «Sin sellos», siempre visibles; en la computadora en el renglón de la etiqueta (columna `max-w-3xl`, campo más angosto); en el celular debajo (web y app)
- [x] 4.4 Menos margen arriba y abajo de la tarjeta en la computadora
- [x] 4.5 «Pagás desde» arriba de las cuentas y nombres largos cortados con «…» (web; la app ya los cortaba)
- [x] 4.6 Volver desde el pago lleva a donde se abrió: detalle de la tarjeta o resumen (web; la app usa el historial)

## 5. Verificación

- [x] 5.1 Capturas en Storybook a 390 y 1366 px
- [x] 5.2 `pnpm verify`
