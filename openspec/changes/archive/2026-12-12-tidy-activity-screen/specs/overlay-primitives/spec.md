## ADDED Requirements

### Requirement: Los overlays con scrim comparten una sola intensidad de oscurecido

Todo overlay de la app que oscurece la pantalla detrás de su panel —`Drawer` y `Dialog` en web; `Drawer`, `BottomSheet` y las hojas propias con scrim en la app nativa (como la del selector de mes y la de filtros de movimientos)— SHALL usar **el mismo color de scrim**: el navy de la marca a ~60% de opacidad. En web, el desenfoque suave que acompaña al scrim SHALL mantenerse. Antes era ~30%, y con un formulario abierto el resto de la pantalla seguía compitiendo por la atención.

El color del scrim SHALL definirse **una sola vez** en `@grana/ui-tokens` y leerse desde ahí en las dos plataformas. NO SHALL escribirse como valor literal en cada overlay.

Las pantallas que el sistema operativo presenta como modal —en la app nativa, los formularios del grupo `(forms)`, entre ellos el alta de movimiento— quedan fuera: su oscurecido lo dibuja el sistema y no es configurable.

#### Scenario: El panel de alta en web oscurece bastante el fondo

- **WHEN** el usuario abre «Registrar movimiento» en Actividad, en escritorio o a ancho de teléfono
- **THEN** el resto de la pantalla queda detrás de un scrim navy a ~60% de opacidad
- **AND** el formulario es lo único que se lee con claridad

#### Scenario: Todos los overlays oscurecen igual

- **WHEN** el usuario abre, en la app nativa, la hoja de filtros de Actividad y después el selector de mes del dashboard
- **THEN** las dos oscurecen el fondo con el mismo color e intensidad
- **AND** un diálogo de confirmación en web usa también ese mismo scrim

#### Scenario: El valor vive en un solo lugar

- **WHEN** un desarrollador busca dónde se define el color del scrim
- **THEN** lo encuentra una sola vez en `@grana/ui-tokens`
- **AND** ningún overlay de web ni de la app nativa lo escribe como valor literal
