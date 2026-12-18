## MODIFIED Requirements

### Requirement: El usuario puede ver el detalle de una transacción

El sistema SHALL exponer una pantalla de detalle `/activity/[txId]` para cada movimiento, que muestre toda la información asociada al movimiento (campos según su `kind`), las cuotas hermanas cuando es una compra en cuotas (madre o hija), los reintegros vinculados cuando corresponde, y la regla recurrente que lo generó cuando aplica. La pantalla SHALL respetar el origen de navegación (`?from=account:<id>` o `?from=card:<id>`) para resolver el destino del "Volver".

La **presentación visual** SHALL seguir una **anatomía fija** que se adapta al tipo, con tres bloques:

- **TOPBAR**: una sola fila; a la izquierda el «Volver» (chevron + label «Actividad») que resuelve al destino del back; a la derecha las acciones disponibles. En este alcance las acciones son **dos íconos**: **Eliminar** (tacho, borde neutro, hover en tono peligro) y **Editar** (lápiz, fondo navy), sin menú. Editar abre el drawer de edición en contexto cuando está disponible, o navega a `[txId]/edit`; Eliminar abre un diálogo de confirmación con copy contextual. Bajo `sm` la fila es sticky; las acciones son las mismas en todos los anchos.
- **HERO**: una tarjeta con banda superior tintada por el tono del tipo (`radial-gradient` con `--tone-soft`). Contiene el **ícono de categoría** en un cuadro redondeado tintado (88px desktop / 72px mobile), un **título** (descripción o categoría del movimiento), el **monto grande** tonal (60px desktop / 46px mobile) con el currency symbol más chico y opaco y los decimales según `showCents`, una **línea de contexto** (ej. "Gasto · pago único en efectivo"), y una fila de **chips**: `fecha` · `medio de pago` · `categoría` · `subcategoría`. Para transferencias el hero lleva además un eyebrow "Transferencia interna" sobre el título.
- **GRILLA "de un vistazo"**: tiles en cards blancos (radius ~20px) en **2 columnas desktop / 1 columna mobile** que **cambian por tipo**. El tile **"Peso en el mes"** SHALL ir **siempre al final** (primero el detalle del movimiento, después el contexto del mes).

El color del monto/hero (tone) lo define el **tipo**, seteado con una clase en el contenedor raíz:

- gasto → terracotta (`--terracota`), signo `−` (U+2212).
- ingreso → emerald-deep (`--emerald-deep`), signo `+`.
- transferencia → slate (`--slate`), **sin signo**.

Los **tiles por tipo** SHALL ser:

- **gasto simple**: Pagado con · Detalle (fecha) · Descripción · Peso en el mes.
- **cuotas**: En cuotas (barra de pagadas/restantes + próxima + fin) · Pagado con · Detalle (total + valor cuota) · Descripción · Peso en el mes.
- **compartido**: Te toca pagar (tu parte) · Pagado con · Dividido entre (personas con su parte, **sin** badge de estado de liquidación) · Detalle · Descripción.
- **reintegro**: Resultado neto (pagaste + reintegro = costo neto, con el movimiento vinculado clickeable) · Pagado con · Detalle · Descripción.
- **recurrencia**: Recurrencia (próximo cobro · activa desde · nº de cobros) · Pagado con (acumulado) · Historial de cobros (barras de los últimos 6 meses) · Descripción.
- **ingreso**: Acreditado en · Detalle (origen) · Descripción · Peso del mes (% de ingresos).
- **transferencia**: Movimiento (origen → destino) · callout "no cuenta como gasto ni ingreso" · Detalle · Descripción.

**Reglas de negocio** que la presentación SHALL respetar:

- App de gestión, **NO** opera pagos: NUNCA mostrar número de tarjeta; solo **nombre + tipo** del medio de pago.
- Los movimientos guardan **solo fecha** (sin hora).
- No existe estado "confirmado": el detalle SHALL mostrar un estado **solo cuando informa algo real** — *Reintegrado* (reintegro recibido), *Completada* (transferencia), *Acreditado* (ingreso).
- Las **transferencias no afectan el balance del mes** (no son gasto ni ingreso); el callout lo explicita.
- El campo de texto libre se rotula **"Descripción"** (no "Nota").

La lógica de qué campos mostrar por kind, el manejo de cuotas hermanas, los reembolsos vinculados y el back navigation NO cambia — preserva el comportamiento de datos del componente actual. El **banner de recurrencia** (link a la regla) se mantiene en el layout de la página (`page.tsx`), arriba del hero.

#### Scenario: El detalle se abre y muestra los campos correctos según el kind

- **WHEN** el usuario abre `/activity/[txId]` de un gasto categorizado en una cuenta cash
- **THEN** el detalle muestra el hero con tone gasto (terracotta), monto con signo `−`, ícono de la categoría con bg tintado, título y línea de contexto, y los chips fecha · medio de pago · categoría · subcategoría
- **AND** la grilla muestra los tiles "Pagado con", "Detalle", "Descripción" (si la tiene) y "Peso en el mes" al final
- **AND** el botón "Volver" resuelve al destino que indica `?from=` o, por defecto, a `/activity`

#### Scenario: Compra en cuotas muestra el tile de progreso de cuotas

- **WHEN** el usuario abre el detalle de una compra en cuotas (madre o hija)
- **THEN** el hero muestra la descripción de la compra y el monto total
- **AND** un tile "En cuotas" muestra la barra de cuotas pagadas/restantes, el valor por cuota, la próxima fecha y la fecha de fin
- **AND** un tile "Detalle" muestra el total de la compra y el desglose `n × valor cuota`

#### Scenario: Gasto con reintegro muestra el resultado neto

- **WHEN** el usuario abre el detalle de un gasto con uno o más reintegros recibidos
- **THEN** un tile "Resultado neto" muestra `pagaste` + `reintegro` = `costo neto`
- **AND** lista el/los movimiento(s) de reintegro vinculado(s), clickeable(s) hacia su propio detalle

#### Scenario: Gasto compartido muestra las partes sin estado por persona

- **WHEN** el usuario abre el detalle de un gasto compartido de un hogar de varias personas
- **THEN** un tile "Te toca pagar" muestra la parte propia del usuario
- **AND** un tile "Dividido entre" lista a cada persona con su parte, **sin** badge "Te debe"/"Saldado" (el modelo no guarda el estado de liquidación por transacción)

#### Scenario: La transferencia explicita que no afecta el balance

- **WHEN** el usuario abre el detalle de una transferencia entre cuentas propias
- **THEN** el hero usa tone transferencia (slate) y el monto se muestra **sin signo**
- **AND** un tile "Movimiento" muestra origen → destino y un callout aclara que no cuenta como gasto ni ingreso

#### Scenario: El back navigation respeta el origen

- **WHEN** el usuario abre `/activity/[txId]?from=account:abc-123` y hace click en "Volver"
- **THEN** el sistema navega a `/accounts/abc-123`
- **AND** cuando `?from=card:xyz`, navega a `/cards/xyz`
- **AND** cuando no hay `?from=`, navega a `/activity`

#### Scenario: El AlertDialog de eliminar tiene copy contextual

- **WHEN** el usuario elige "Eliminar" en el detalle de una compra en cuotas madre
- **THEN** el AlertDialog muestra el warning de eliminar la compra y todas sus cuotas
- **AND** cuando el movimiento es un pago de resumen, el warning explica que las cuotas del período volverán a pendientes
- **AND** en todos los otros casos, el warning genérico

#### Scenario: Transacción de otro usuario no es accesible

- **WHEN** el usuario intenta acceder directamente a la URL de una transacción que no le pertenece
- **THEN** el sistema retorna `notFound()` (la RLS filtra la fila; la página renderiza 404)

## REMOVED Requirements

### Requirement: El back del detalle se renderea como ícono solo, sin label de texto

**Reason**: El detalle ya no muestra un ícono solo: desde que su barra superior se comparte con el detalle de una regla recurrente, el «Volver» es un chevron con el label «Actividad». Cómo se ve ese «Volver» lo fija el requirement «Las rutas hijas bajo (app) muestran un «Volver» con label hacia su padre (web)» de `page-header`, que pide un label visible.

**Migration**: El destino del «Volver» según `?from=` (cuenta, tarjeta o `/activity`) sigue pedido por el requirement «El usuario puede ver el detalle de una transacción» de esta misma capability, en su escenario «El back navigation respeta el origen», ampliado para cubrir los tres destinos.
