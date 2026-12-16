## ADDED Requirements

### Requirement: Las pantallas sin tab bar compensan el safe-area inferior en su contenido scrolleable

En una pantalla sin tab bar —las pantallas de carga dentro de un tab, ver «El tab bar se ve en toda la app, salvo en las pantallas de carga»— desaparece el único elemento que pintaba el safe-area inferior (el tab bar aplica `paddingBottom: Math.max(14, insets.bottom)`). El contenedor scrolleable raíz de cada una de esas pantallas SHALL agregar un padding inferior de al menos `insets.bottom` a su `contentContainer`, de modo que la última fila del contenido quede alcanzable y no tapada por el home indicator de iOS ni por la barra de gestos de Android.

Las pantallas de formulario que usan `FormScreen` ya cumplen esta regla vía su `contentClassName` por defecto (`pb-28`) y NO requieren cambios.

#### Scenario: La última fila de una pantalla sin tab bar queda por encima del home indicator

- **WHEN** un usuario scrollea hasta el final del pago de un resumen o de saldar una deuda en un dispositivo con safe-area inferior mayor a cero
- **THEN** la última fila del contenido se ve completa por encima del home indicator / barra de gestos
- **AND** el espacio libre bajo esa fila es al menos `insets.bottom`

### Requirement: El tab bar tiene cinco posiciones, con el «+» al centro y Menú como pestaña

`apps/mobile` SHALL renderizar el tab bar con cinco posiciones, en este orden:

1. **Inicio** (route `dashboard`) — pestaña habilitada.
2. **Actividad** (route `activity`) — pestaña habilitada.
3. **«+»** — la acción de registrar un movimiento (lo que pasa al tocarla lo fija la spec `movement-form`). No es un destino navegable.
4. **Hogar** (route `home`) — pestaña **habilitada**: navega al módulo Compartido (ver capability `shared`). La pantalla `home` NO SHALL renderizar un placeholder; el badge "Próximamente" NO SHALL mostrarse sobre este slot.
5. **Menú** — acción que abre el `AppMenu` (bottom sheet modal).

Reglas:

- Las pestañas Inicio, Actividad y Hogar SHALL renderizarse como hoy: ícono + label vertical, ocupando ancho equitativo dentro del tab bar.
- **Menú** SHALL renderizarse con el mismo aspecto que las pestañas —ícono de hamburguesa y la etiqueta «Menú», en los colores de una pestaña—, NO como un botón circular verde. Presionarlo abre el `AppMenu`; mientras el `AppMenu` está abierto, y en las secciones que se abren desde él, Menú SHALL marcarse como activo y ninguna otra pestaña.
- El **«+»** SHALL ser el **único elemento verde** del tab bar en reposo, aparte del color de la pestaña activa: un círculo con fondo `--positive` e ícono blanco, **más grande** que los íconos de las pestañas, **elevado** de modo que su centro cae sobre el borde superior del tab bar (sobresale la mitad), rodeado por un borde del color del tab bar que lo despega del contenido, y con la etiqueta «Nuevo» debajo, alineada con las de las otras cuatro posiciones. SHALL tener la misma forma, tamaño y posición que el «+» de web-mobile (spec `web-app-shell`).
- Todas las posiciones SHALL mantenerse en la misma fila del tab bar: ninguna es un botón flotante sobre el contenido ni un botón en un header.
- "Tarjetas" NO SHALL aparecer como slot del tab bar; sigue navegable desde el `AppMenu` y vía deep link.
- Las subpantallas de Compartido se pushean desde el tab Hogar (ver capability `shared`); cuáles muestran el tab bar lo fija el requirement de visibilidad del tab bar.

Los nombres de archivo bajo `apps/mobile/app/(app)/` SHALL estar en inglés (`activity`, `cards.tsx`, etc.), alineados con la regla "código en inglés" definida en `project-conventions`. La etiqueta visible al usuario ("Actividad", "Tarjetas") se resuelve via `@grana/i18n-messages` y es independiente del nombre del archivo.

#### Scenario: El tab bar contiene las 5 posiciones en el orden definido

- **WHEN** un usuario abre la app y observa el tab bar inferior
- **THEN** ve, de izquierda a derecha: Inicio, Actividad, «+», Hogar, Menú
- **AND** no ve un slot llamado "Tarjetas"
- **AND** el slot Hogar se ve habilitado (sin badge "Próximamente")

#### Scenario: Menú se ve como pestaña y el «+» es lo único verde

- **WHEN** un usuario observa el tab bar en el dashboard
- **THEN** Inicio, Actividad, Hogar y Menú muestran ícono + label vertical; Menú con ícono de hamburguesa y sin fondo verde
- **AND** el «+» está al centro, más grande, sobresaliendo la mitad por encima del borde del tab bar, con fondo verde, ícono blanco y la etiqueta «Nuevo»

#### Scenario: El tab Hogar navega al módulo Compartido

- **WHEN** un usuario presiona el slot Hogar
- **THEN** navega a la pantalla `home`, que renderiza el módulo Compartido (uno de sus tres estados)
- **AND** no ve un placeholder de texto ni una pantalla vacía

#### Scenario: Menú abre el AppMenu

- **WHEN** un usuario presiona Menú
- **THEN** el `AppMenu` bottom sheet aparece desde la parte inferior de la pantalla
- **AND** mientras está abierto, Menú se muestra activo y ninguna otra pestaña

### Requirement: El tab bar se ve en toda la app, salvo en las pantallas de carga

El tab bar SHALL renderizarse en **todas las pantallas de la capa de tabs**: los tres tabs, las secciones que se abren desde el `AppMenu` (`accounts`, `cards`, `savings`, `settings`) con todas sus pantallas internas, y las pantallas pusheadas dentro de un tab (por ejemplo la configuración del Hogar y la cuenta corriente).

La única excepción son las **pantallas de carga**: pantallas cuyo propósito es completar un formulario y confirmarlo. Las de alta y edición viven en `(forms)`, presentadas por encima de toda la capa de tabs, así que el tab bar nunca queda debajo de ellas. Las que viven dentro del stack de un tab —hoy el pago de un resumen (`cards/[id]/periods/[periodId]/pay`), las monedas de una cuenta (`accounts/[id]/currency`), el cambio de contraseña (`settings/password`) y saldar una deuda del hogar (`home/settle`)— SHALL renderizarse sin tab bar. Una pantalla de carga nueva dentro de un tab SHALL sumarse a esa excepción; cualquier otra pantalla nueva muestra el tab bar sin hacer nada.

En una sección que se abre desde el `AppMenu`, la pestaña marcada SHALL ser **Menú**. La pantalla raíz de cada una de esas secciones SHALL seguir declarando su `backLink` al dashboard (`href: '/(app)/dashboard'`, label `t('nav.dashboard')`), y sus rutas hijas su back-link al parent inmediato.

El contenido scrolleable de toda pantalla que muestra el tab bar SHALL dejar espacio al final para que el tab bar —y el «+» que sobresale— no tape la última fila.

#### Scenario: Cada sección del Menú se abre con el tab bar y Menú marcado

- **WHEN** un usuario abre el `AppMenu` y navega a Cuentas, Tarjetas, Ahorro o Configuración
- **THEN** la pantalla se renderiza con el tab bar y Menú marcado como activo
- **AND** el header sigue mostrando el back-link `← Inicio` (`← Home` en `en`) arriba del título

#### Scenario: Los detalles de cuenta y de tarjeta muestran el tab bar

- **WHEN** un usuario navega a `/accounts/[id]`, `/cards/[id]` o los resúmenes de una tarjeta
- **THEN** la pantalla se renderiza con el tab bar y Menú marcado
- **AND** su header muestra el back-link al parent inmediato
- **AND** al scrollear hasta el final, la última fila no queda tapada por el tab bar

#### Scenario: Una pantalla de carga dentro de un tab esconde el tab bar

- **WHEN** un usuario abre el pago de un resumen, las monedas de una cuenta, el cambio de contraseña o saldar una deuda del hogar
- **THEN** la pantalla se renderiza sin tab bar

#### Scenario: Las pantallas internas del Hogar muestran el tab bar

- **WHEN** un usuario entra a la configuración del Hogar o a la cuenta corriente desde el tab Hogar
- **THEN** la pantalla se renderiza con el tab bar y Hogar marcado
- **AND** su back-link sigue apuntando al Hogar

## REMOVED Requirements

### Requirement: Las secciones chromeless compensan el safe-area inferior en su contenido scrolleable

**Reason**: Las secciones del Menú dejan de ser chromeless: muestran el tab bar, que ya pinta el safe-area inferior. La regla queda para las pantallas de carga, que siguen sin tab bar.
**Migration**: Ver «Las pantallas sin tab bar compensan el safe-area inferior en su contenido scrolleable».

### Requirement: El tab bar diferencia visualmente la acción de menú de las pestañas de navegación

**Reason**: El menú deja de ser un botón circular distinto de las pestañas y se suma el «+» central: la regla de cuatro slots ya no aplica.
**Migration**: Ver «El tab bar tiene cinco posiciones, con el «+» al centro y Menú como pestaña».

### Requirement: El tab bar se muestra sólo en los tabs reales, y toda sección del Menú declara su propia salida

**Reason**: El tab bar deja de esconderse en las secciones del Menú y en las pantallas internas de los tabs: el «+» tiene que estar disponible en toda la app.
**Migration**: Ver «El tab bar se ve en toda la app, salvo en las pantallas de carga». Los `backLink` de las raíces de sección se mantienen.

