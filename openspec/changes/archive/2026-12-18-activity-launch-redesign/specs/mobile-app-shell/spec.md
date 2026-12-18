## MODIFIED Requirements

### Requirement: El AppMenu sheet aplica la paleta de marca

El componente `AppMenu` (bottom sheet modal abierto por el botón de menú) SHALL leer sus colores desde tokens (no literales hex). Al presionar un item del menú, el item SHALL mostrar un feedback visual breve con un tinte `--positive` translúcido como fondo activo, salvo el item destructivo "Salir" que SHALL mostrar un tinte `--error` translúcido.

El `Modal` que aloja al `AppMenu` SHALL configurarse con `statusBarTranslucent` y `navigationBarTranslucent` para que el overlay dim cubra la pantalla completa en Android (incluyendo status bar y nav bar del sistema).

El `AppMenu` SHALL contener los siguientes items en este orden, el mismo que el menú de la web a ancho de teléfono (spec `web-app-shell`):

1. **Cuentas** (route `/accounts`).
2. **Ahorro e inversión** (route `/savings`).
3. **Tarjetas** (route `/cards`).
4. **Recurrencias** (route `/activity/recurring`).
5. **Configuración** (route `/(app)/settings`).
6. (divisor)
7. **Salir** — item destructivo que cierra la sesión (`signOut` de `@grana/backend`).

Cada item habilitado, al presionarlo, SHALL cerrar el sheet y navegar a su ruta. "Hogar" NO SHALL aparecer en el `AppMenu` (vive en el tab bar).

#### Scenario: El AppMenu contiene los items en el orden definido

- **WHEN** un usuario abre el `AppMenu`
- **THEN** ve, de arriba a abajo: Cuentas, Ahorro e inversión, Tarjetas, Recurrencias, Configuración, (divisor), Salir
- **AND** no ve un item llamado "Hogar"

#### Scenario: Press de Recurrencias navega a la gestión de recurrencias

- **WHEN** un usuario presiona el item "Recurrencias" en el `AppMenu`
- **THEN** el sheet del menú se cierra
- **AND** la app navega a `/activity/recurring`

#### Scenario: Press del item Configuración navega a /settings

- **WHEN** un usuario presiona el item "Configuración" en el `AppMenu`
- **THEN** el sheet del menú se cierra
- **AND** la app navega a `/(app)/settings`

#### Scenario: Press de un item muestra feedback emerald

- **WHEN** un usuario presiona el item "Tarjetas" en el `AppMenu`
- **THEN** el item muestra un fondo emerald translúcido durante el press

#### Scenario: Press del item Salir muestra feedback error

- **WHEN** un usuario presiona el item "Salir" en el `AppMenu`
- **THEN** el item muestra un fondo terracotta/error translúcido durante el press
