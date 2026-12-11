# Tareas

## Web

- [x] 1. Medir el antes con un Storybook temporal (fuera del repo): 1880×916 entra; 1504×733
      (1880×916 al 125 %) y 390×844 no — en el teléfono sobraban 90 px con una moneda y 150 px
      con dos, y el botón de pagar quedaba afuera.
- [x] 2. Armazón del alta de movimiento en el drawer: encabezado, cuerpo `py-5`/`gap-4`
      (`py-3`/`gap-2.5` en el teléfono) y pie fijo con Pagar (sin Cancelar, como el alta de
      movimiento). El error del servidor pasa al pie.
- [x] 3. Pagar desde y Fecha en la línea de su título; Hoy / Ayer en la fecha (Ayer se oculta si
      cae antes del alta).
- [x] 4. Total / Mitad en una línea; el aviso sólo con resto o inversión. Qué pasa al pagar se
      probó en renglones y volvió a sus dos tarjetas con flecha, a pedido: entra igual.
- [x] 5. La página `/shared/settle` (sin drawer) sigue siendo una columna simple.

- [x] 5b. Segunda vuelta tras la prueba manual: fecha ajustada a su contenido, rótulos con ancho
      natural en el teléfono, montos de las tarjetas que entran en dólares a 360 px, símbolo `U$D`,
      sin Cancelar en el pie y sin «Los dólares siguen su propia cuenta».

- [x] 5c. Tercera vuelta: fecha + Hoy / Ayer a la derecha; saldo de la cuenta sin «disponible»;
      sin «Le debés …» en el teléfono; sin «Compartido · Julieta» en el encabezado (con el título
      centrado contra la X); selector ARS / USD fino. Revisado en captura, no sólo medido.

## Nativo

- [x] 6. La misma distribución con las filas agrupadas del formulario de movimiento nativo, y la
      explicación de quién confirma, que faltaba.
      Qué pasa al pagar pasa a las mismas dos tarjetas con flecha que web.

## QA

- [x] 7. Web, medido con Storybook temporal: sin scroll en 1880×916, 1504×733, 390×844 y 360×800, con una y
      con dos monedas, en pago parcial, pago de más, con Ayer, en USD y en el estado «Enviado».
      La página suelta se revisó en captura. A 360×800 se verificó además que nada se recorte ni
      desborde a lo ancho, en pesos y en dólares (16 de 16). Única excepción de alto: 1504×733, dos
      monedas, pago parcial — sobran 21 px de margen inferior, con el botón de pagar fijo a la vista.
- [x] 8. Nativo, montando la pantalla real con datos simulados: precarga (sólo pesos, sólo
      dólares, las dos y el cambio de moneda), lo escrito no se pisa, Total / Mitad, Hoy / Ayer,
      el aviso de abajo y la explicación de quién confirma. 8 de 8.
- [x] 8b. Nativo, tras la revisión en el simulador (iPhone 16 Pro): abría sin cuenta elegida —sin
      «Qué pasa al pagar» y con el botón deshabilitado—, la Mitad de $31.993 decía $15.996 (web dice
      $15.997: el motor del iPhone redondea el .5 al par) y faltaba la calculadora. Ahora abre con la
      primera cuenta, el formateador de montos redondea antes de pasar el número al motor (test que
      falla sin el arreglo) y la calculadora está junto al monto. Montando la pantalla real: 5 de 5.
- [x] 8c. Nativo: la cuenta no mostraba su ícono, que web sí muestra. Ahora aparece en «Pagar desde» y
      en la lista para elegirla, y cambia al elegir otra. Montando la pantalla real: 1 de 1.
- [ ] 9. Ver en un teléfono que la pantalla nativa entra sin scroll. **Destildada a propósito**: la
      altura real sólo se mide en el aparato. Anotada en `docs/qa/pruebas-pendientes.md`.

## Spec y cierre

- [x] 10. Delta en `openspec/specs/shared/spec.md`, construido extrayendo el requirement del spec
      vivo con un script para no perder sus diez escenarios.
- [x] 11. `pnpm verify`.
- [x] 12. Change archivado en la branch, antes del merge.
