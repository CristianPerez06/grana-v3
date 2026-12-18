## MODIFIED Requirements

### Requirement: El tab bar se ve en toda la app, salvo en las pantallas de carga

El tab bar SHALL renderizarse en **todas las pantallas de la capa de tabs**: los tres tabs, las secciones que se abren desde el `AppMenu` (`accounts`, `cards`, `savings`, `settings`) con todas sus pantallas internas, y las pantallas pusheadas dentro de un tab (por ejemplo la configuración del Hogar y la cuenta corriente).

La única excepción son las **pantallas de carga**: pantallas cuyo propósito es completar un formulario y confirmarlo. Las de alta y edición viven en `(forms)`, presentadas por encima de toda la capa de tabs, así que el tab bar nunca queda debajo de ellas. Las que viven dentro del stack de un tab —hoy el pago de un resumen (`cards/[id]/periods/[periodId]/pay`), el cambio de contraseña (`settings/password`) y saldar una deuda del hogar (`home/settle`)— SHALL renderizarse sin tab bar. Una pantalla de carga nueva dentro de un tab SHALL sumarse a esa excepción; cualquier otra pantalla nueva muestra el tab bar sin hacer nada.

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

- **WHEN** un usuario abre el pago de un resumen, el cambio de contraseña o saldar una deuda del hogar
- **THEN** la pantalla se renderiza sin tab bar

#### Scenario: Las pantallas internas del Hogar muestran el tab bar

- **WHEN** un usuario entra a la configuración del Hogar o a la cuenta corriente desde el tab Hogar
- **THEN** la pantalla se renderiza con el tab bar y Hogar marcado
- **AND** su back-link sigue apuntando al Hogar
