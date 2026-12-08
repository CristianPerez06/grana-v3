# Vencimientos por revisar como pantalla propia

## Contexto

Hoy, Inicio, Movimientos y el hub de recurrencias (este último solo en web) muestran el bloque
desplegable «Vencimientos por revisar». El bloque ya arranca plegado, pero plegado sigue mostrando
**una línea por cada recurrencia trabada**, que no se puede cerrar. Cuando se acumulan muchas, el
bloque ocupa media pantalla en cada visita.

Este handoff reemplaza el bloque por un **aviso compacto** que lleva a una **pantalla propia**, donde
están las filas con sus acciones.

> Las maquetas son una **referencia visual, no la norma**. La norma va a ser la spec del cambio. Los
> hex de `shared.css` copian `@grana/ui-tokens` solo para que el mock se vea fiel: la implementación
> usa los tokens.

## Decisiones tomadas

1. **Inicio, Movimientos y el hub cambian el bloque por el aviso**, en web y en nativo. El aviso
   sigue en Inicio a propósito: la spec lo puso ahí porque, cuando estaba solo en Movimientos, la
   gente tenía vencimientos sin revisar y no se enteraba.
2. **El aviso es una sola línea**: cuántos vencimientos hay por revisar (el mismo conteo que hoy
   muestra el bloque, incluidos los de fecha futura). Al principio tenía un segundo renglón con
   «N recurrencias trabadas», pero se sacó: la pantalla a la que lleva no dice cuáles son (ver
   punto 4), y el aviso no debe prometer lo que la pantalla no muestra. El dorado ya avisa que hay
   algo atrasado.
3. **El color depende de si algo ya llegó a su fecha**: dorado si hay al menos un vencimiento de hoy
   o anterior, neutro (slate) si todo es futuro.
4. **Pantalla nueva en `/transactions/recurring/review`**, igual en web y en nativo. Tiene las mismas
   filas y acciones que el bloque actual (Confirmar, «Ya lo tengo cargado», Omitir, editar antes de
   confirmar, aviso de saldo negativo) y, si corresponde, el aviso de «todavía estamos recuperando».
   No se pliega nada y **no hay una línea por cada recurrencia trabada**: con muchas trabadas se volvía un listado
   largo, y la lista de vencimientos ya muestra cada uno con su atraso.
5. **Volver** lleva a la pantalla desde la que entraste. Si entraste directo por la URL, lleva al hub.
6. **Después de resolver el último vencimiento**, la pantalla muestra «Todo al día» con un botón
   «Volver», y el aviso de éxito sigue a la vista. No queda vacía ni te saca sola.
7. **Sin nada por revisar, el aviso no se renderiza** en ninguna de las tres pantallas.
8. **Si la lectura falla**, se sigue mostrando el aviso de error que existe hoy
   (`RecurrenceFailureNotice`), en el lugar del aviso nuevo.

## Archivos

| Archivo | Qué muestra |
|---|---|
| `web/review-pending.html` | Escritorio: Inicio (dorado), Movimientos (neutro), hub, pantalla «Por revisar» y «Todo al día» |
| `mobile/web-mobile.html` | Web debajo de `md`: las mismas pantallas, con el chrome que copia al nativo |
| `mobile/native.html` | App nativa: las mismas pantallas |
| `components/review-alert.html` | Variantes del aviso: dorado, neutro, error, cargando, vacío |

## Implementación inspeccionada

- `apps/web/lib/recurrences/components/pending-recurrences-block.tsx`: el bloque actual
  (encabezado plegable, líneas de trabadas fuera del pliegue, filas, aviso de éxito).
- `apps/web/lib/recurrences/components/pending-recurrences-block-container.tsx`: lectura en el
  cliente y manejo de "no se pudo leer" (`reviewFeedState`).
- `apps/web/app/(app)/dashboard/_components/dashboard-content.tsx`,
  `apps/web/app/(app)/transactions/_components/transactions-content.tsx`,
  `apps/web/app/(app)/transactions/recurring/page.tsx`: dónde se monta hoy en web.
- `apps/mobile/components/recurrences/PendingRecurrencesBlock.tsx`, montado en
  `apps/mobile/app/(app)/(tabs)/dashboard.tsx` y `apps/mobile/app/(app)/(tabs)/transactions/index.tsx`. El hub
  nativo (`transactions/recurring/index.tsx`) no lo monta.
- `@grana/recurrences`: `stuckRules`, `reviewUrgency`, `REVIEW_BLOCK_STARTS_OPEN`.
- Spec `transactions`: «El módulo Movimientos muestra los vencimientos por revisar separados del
  historial» y «La app nativa muestra los pendientes recurrentes y la sugerencia en el feed». Las dos
  cambian con este handoff.

## Para resolver en el diseño del cambio

- **Copy nuevo** para el aviso: plural de «N vencimientos por revisar», y «Todo al día» como título del estado vacío. Va en `recurrences.*` de
  `@grana/i18n-messages`.
- **Qué deja de existir**: el encabezado plegable, `REVIEW_BLOCK_STARTS_OPEN` y el estado de
  pliegue. Si se borran, se borran también sus escenarios de la spec.
- **«Trabada» sale de la interfaz.** Ni el aviso ni la pantalla la muestran. La spec hoy exige
  nombrar cada recurrencia trabada, con desde cuándo y cuántas; esa parte del requirement se quita.
  Hay que decidir si `stuckRules` (`@grana/recurrences`) se borra o queda sin uso, y qué pasa con
  sus tests.
- **Mientras carga** (variante D): un esqueleto del mismo alto o nada, como hoy.
- **El borde dorado `#EAD9A8`** está escrito a mano en el bloque web. El aviso lo reusa, así que
  conviene convertirlo en token.
- **Área táctil de 44px**: se resuelve con `::after` en web y con `hitSlop` en nativo, como el resto
  de las acciones.
