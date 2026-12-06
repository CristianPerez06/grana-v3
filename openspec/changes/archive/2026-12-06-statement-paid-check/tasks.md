## 1. Web

- [x] 1.1 Reemplazar la línea «Pagado»/«Pendiente» de cada fila por un tilde verde junto al monto, solo en consumos pagados, con `title` y `aria-label` «Pagado»

## 2. Nativo

- [x] 2.1 Sumar `paid` a `MovementRow` y `paidIds` a `MovementList`, con el tilde junto al monto y `accessibilityLabel` «Pagado»
- [x] 2.2 Pasar los consumos pagados desde la pantalla del resumen

## 3. Verificación

- [x] 3.1 `pnpm verify`
