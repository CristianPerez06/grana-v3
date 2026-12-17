## Why

Muchas pantallas de la app nativa arman su tarjeta a mano: un `View` con las clases del recuadro escritas una por una (`rounded-* border bg-card …`), en lugar de usar el primitivo `Card`. El spec ya lo prohíbe, pero hasta ahora lo decía pensando en la web. El costo se ve en la app: unas tarjetas tienen sombra y otras no, unas tienen el borde suave y otras el normal, y unas tienen esquinas de 16px y otras de 18px. Y si mañana cambia cómo se ve una tarjeta, esas pantallas no se enteran (issue #264).

## What Changes

- Todas las superficies nativas con aspecto de tarjeta pasan a componer `Card`: Inicio (saldo, gastos, compromisos, franja de Compartido), Actividad (detalle de un movimiento, recurrencias), el formulario de movimiento y el de recurrencia, Tarjetas (billetera, detalle, resúmenes, pago), Cuentas, Categorías, Hogar (ajustes, cuenta corriente, liquidar), Ahorro (propósitos, desglose) y el cierre del onboarding. También los esqueletos de carga que dibujan el marco de una tarjeta, para que cambien junto con ella.
- **Cambio visual chico y parejo**: todas esas tarjetas quedan con el recuadro de `Card` — sombra suave, borde normal y esquinas de 18px —, igual que la web a ancho de teléfono. Antes cada pantalla tenía su variante.
- El spec deja escrita la regla para la app nativa: qué cuenta como tarjeta y qué no (campos, chips, botones, recuadros punteados), que a `Card` solo se le pasa layout y espaciado, y que una tarjeta tocable entera envuelve el `Card` en un `Pressable`.

No entra en este cambio:
- Las tarjetas que hoy cambian de tono (el bloque de reintegros a confirmar con borde pizarra, la sección de cuentas archivadas con borde punteado). Necesitan una variante nueva en el contrato y quedan anotadas.
- Las tarjetas armadas a mano en la web. Siguen ahí y quedan anotadas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `ui-foundations`: la regla «las superficies tipo tarjeta componen `Card`» se extiende explícitamente a la app nativa, con lo que se le puede pasar a `Card` y lo que no cuenta como tarjeta.

## Impact

- `apps/mobile`: unas 55 pantallas y componentes pasan de un `View` con el recuadro a `Card`. No cambia ningún contrato ni ningún dato.
- La web no cambia.
