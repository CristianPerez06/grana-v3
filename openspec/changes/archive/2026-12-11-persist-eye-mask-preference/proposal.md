# Que el ojo se acuerde

## Why

El botón del ojo tapa los importes del Inicio. Hoy hace dos cosas distintas según dónde lo
uses: en web se acuerda de que lo activaste —al navegar, y también mañana cuando volvés— y en
nativo se olvida en cuanto te vas del tab.

La decisión de producto es que **se acuerde en los tres momentos**: al moverte dentro del Inicio,
al salir de la pantalla y volver, y al cerrar y reabrir la app. El razonamiento: si el ojo se
olvida cuando salís de la pantalla, el botón no te hace caso. Tapás los montos, vas a Movimientos,
volvés, y están destapados otra vez. Eso no es privacidad, es un botón que miente. Una preferencia
declarada —"no quiero mi plata en pantalla"— se declara una vez.

### El spec se contradecía

Dos requirements del spec de `dashboard` no podían ser verdad a la vez:

- El del header manda leer `getEyeMasked()` server-side en el layout para inicializar el provider,
  que es exactamente la cookie que persiste la preferencia.
- El del eye toggle decía que el estado `SHALL NOT persistir entre sesiones ni navegaciones fuera
  del dashboard`.

Web venía cumpliendo el primero y violando el segundo. La decisión resuelve la contradicción a
favor del primero, que además es el que ya estaba implementado y es el que evita el destello de
importes reales en el primer paint.

## What Changes

**Web: nada de comportamiento.** Ya cumple los tres momentos vía la cookie `eye_masked`. Lo único
que cambia es el spec, que dejaba su conducta real fuera de la ley.

**Nativo: dos cosas.**

1. **Deja de olvidarse al cambiar de tab.** Hoy el provider del ojo se remonta a propósito al
   perder el foco del tab. Ese mismo remount es el que devuelve el **selector de mes** al mes
   actual, y eso el spec sí lo quiere. Así que no se trata de quitar el olvido: hay que
   **separar los dos**, para que el mes siga reseteándose y el ojo no.
2. **Se acuerda entre sesiones.** Por el mismo camino que ya usa `show_cents`: el dispositivo
   guarda la preferencia y un provider montado en el layout de la app la expone. No hay que
   inventar mecanismo.

Como la lectura del almacenamiento es asincrónica, **mientras no resuelve se muestra enmascarado**.
Ante la duda se tapa: destapar importes por un instante es el único error de los dos que no se
puede deshacer.

### Alcance: el ojo sigue siendo del Inicio

El ojo tapa los importes del Inicio y nada más, igual que hoy. **Extenderlo a Tarjetas es un change
aparte**, y se dimensionó antes de descartarlo: en nativo hay código a medio escribir
(`CardsMonthHero`, `Wallet` leen `useEyeMask` sin provider que los envuelva, así que reciben
"destapado" siempre y su rama de enmascarado nunca corre); en **web no existe nada** —habría que
construir el tapado en más de diez archivos del módulo— y además hay casos que requieren criterio
propio, como la pantalla de pago de un resumen, donde tapar el monto que estás por pagar sería
absurdo.

Ese código muerto de nativo **se borra en este change**. Código que aparenta tapar y no tapa es
peor que código ausente: el próximo que lo lea va a asumir que Tarjetas enmascara. El punto de
partida del change futuro queda escrito acá, que es donde se busca.

## Impact

Qué **no** cambia:

- Dónde vive el botón (dentro de la card de saldo), ni qué importes tapa.
- El selector de mes sigue sin persistir, en las dos plataformas.
- La preferencia sigue siendo **por dispositivo y por plataforma**, igual que `show_cents` y
  `locale`. Activar el ojo en el teléfono no lo activa en la web. Unificarlas es el change
  pendiente `migrate-ui-prefs-to-db`, que ya está anotado como TODO en el código.
- Sin migración de base de datos.
