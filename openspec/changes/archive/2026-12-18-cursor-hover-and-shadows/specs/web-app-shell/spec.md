## MODIFIED Requirements

### Requirement: El sidebar usa la paleta de marca para estados

El sidebar SHALL aplicar la paleta de tokens de `@grana/ui-tokens` para todos sus estados visuales. En particular:

- **Item activo (nav primaria):** color de acento `--positive` (emerald) en texto e ícono. El fondo del item activo SHALL ser una variante translúcida del mismo emerald (`bg-positive/8`). El item activo NO SHALL usar barra lateral izquierda ni ningún otro indicador de borde; el realce es exclusivamente por color de texto + fondo translúcido.
- **Item inactivo:** texto `text-text` e ícono `text-text`, sin borde lateral. Su hover SHALL ser el velo de estado (`--state-hover`, ver capacidad `ui-foundations`). NO SHALL usar el gris de página, que es casi el color del fondo de las pantallas y hace que el ítem parezca un hueco.
- **Logo:** color `text-navy`.
- **Logout:** texto `text-error`, hover `bg-error/8` (o variante translúcida equivalente). Sin borde lateral.
- **Surface del sidebar:** `bg-card`, borde `border-border-soft`.

Ningún color SHALL estar hardcodeado como hex literal en el sidebar; todos los colores SHALL venir de tokens.

#### Scenario: El item activo se identifica con acento emerald

- **WHEN** un usuario navega a una ruta cubierta por un item del sidebar
- **THEN** ese item se renderiza con texto e ícono en color `--positive`
- **AND** el fondo del item es una variante translúcida del mismo emerald (`bg-positive/8`)
- **AND** el item NO muestra una barra lateral izquierda ni ningún otro borde de acento
- **AND** el resto de los items se renderizan en color `text-text`

#### Scenario: El hover de un item inactivo se distingue del fondo

- **WHEN** el mouse pasa sobre un item inactivo del sidebar
- **THEN** el item se cubre con el velo de estado y se oscurece apenas sobre el blanco del sidebar
- **AND** el mouse muestra la manito

#### Scenario: El sidebar no contiene literales de color hex

- **WHEN** un desarrollador inspecciona el código fuente del sidebar
- **THEN** no encuentra ningún valor `#RRGGBB` ni `rgb(...)` hardcodeado para colores de la paleta
- **AND** todos los colores se referencian vía clases utilitarias de Tailwind o variables CSS de `@grana/ui-tokens`
