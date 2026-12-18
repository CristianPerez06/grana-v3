## ADDED Requirements

### Requirement: Las categorías se ven y se gestionan desde Configuración

El sistema SHALL mostrar una pantalla de gestión de categorías en la sección Configuración. La pantalla lista todas las categorías activas agrupadas en **Del sistema**, **Del hogar** (solo cuando el usuario pertenece a un hogar activo) y **Mías**, con acciones contextuales según el tipo.

Las categorías del sistema se muestran sin acciones de edición/archivar. Las categorías propias y las del hogar muestran acciones de editar y archivar; las del hogar llevan además la marca "Hogar". Todas muestran la opción de agregar subcategorías.

El formulario de crear y de editar una categoría propia SHALL ofrecer, solo a quien pertenece a un hogar activo, el control "Es del hogar" para crearla como del hogar o pasarla al hogar. En el formulario de una categoría que ya es del hogar el control se muestra activo y no se puede desactivar.

Las mutaciones de alta y edición SHALL ocurrir en un **drawer modal** disparado desde el listado/fila, sin cambiar de URL, alineadas con el patrón de `accounts` y `cards`:

- En `apps/web`, la acción `Agregar` del header del listado (`/settings/categories`) SHALL abrir un drawer que monta el form de crear categoría, sin navegar.
- La acción `Editar` de una fila de categoría **propia o del hogar** SHALL abrir un drawer con el form de editar preseteado, sin navegar. Las filas de categoría del sistema NO ofrecen acción de editar.
- No existen páginas de alta ni de edición de categoría (spec `web-app-shell`).
- Las acciones `Ver subcategorías`, `Archivar` y `Eliminar` y sus confirmaciones existentes NO cambian.

El estado abierto/cerrado del drawer SHALL ser estado local del componente y NO SHALL representarse en la URL.

#### Scenario: Lista de categorías con distinción sistema/propias

- **WHEN** un usuario con hogar navega a Configuración > Categorías
- **THEN** ve las categorías del sistema (sin acciones de editar/archivar), las del hogar (con acciones y la marca "Hogar") y las propias (con acciones)
- **AND** cada categoría muestra su nombre, tipo, y cantidad de subcategorías activas

#### Scenario: Sin hogar no hay grupo "Del hogar"

- **WHEN** un usuario sin hogar activo navega a Configuración > Categorías
- **THEN** ve solo los grupos del sistema y propias
- **AND** el formulario de categoría no ofrece el control "Es del hogar"

#### Scenario: Acceso a subcategorías de una categoría

- **WHEN** un usuario toca una categoría en la lista
- **THEN** ve las subcategorías activas de esa categoría
- **AND** puede agregar nuevas subcategorías
- **AND** las subcategorías del sistema aparecen sin acciones de editar/archivar

#### Scenario: Crear categoría abre un drawer desde el listado (web)

- **WHEN** un usuario pulsa `Agregar` en `/settings/categories`
- **THEN** se abre un drawer modal con el form de crear categoría sobre el listado, sin navegar a otra URL
- **AND** el form expone los mismos campos (`name`, `type`, `icon`, `color`, y `Es del hogar` cuando corresponde), con sus validaciones, field errors, form error y estado de submitting

#### Scenario: Editar categoría propia abre un drawer desde la fila (web)

- **WHEN** un usuario pulsa `Editar` en una fila de categoría propia o del hogar
- **THEN** se abre un drawer con el form de edición preseteado (`name`, `icon`, `color`, `Es del hogar`) sin cambiar de dirección
- **AND** en filas de categoría del sistema no se ofrece la acción `Editar`

#### Scenario: Guardar cierra el drawer y refresca el listado (web)

- **WHEN** el submit del drawer (crear o editar) retorna `ok`
- **THEN** el drawer se cierra
- **AND** el listado refleja el alta/edición sin recarga manual (vía `router.refresh()`)

#### Scenario: Cancelar o cerrar el drawer no muta datos

- **WHEN** un usuario cierra el drawer por scrim, `Esc`, o el botón de cancelar
- **THEN** no se invoca la mutation
- **AND** el listado permanece sin cambios
- **AND** si había cambiado algo en el form, antes de cerrar se le pregunta si descarta los cambios (spec `unsaved-changes`); sin cambios, el drawer se cierra sin preguntar

### Requirement: Creación de subcategoría en un panel desde Configuración (web)

`apps/web` SHALL ofrecer la creación de subcategorías desde el listado de subcategorías (`/settings/categories/[id]/subcategories`) en un drawer modal disparado por la acción `Agregar`, sin navegar. El drawer monta el form de crear subcategoría con el `category_id` tomado del path. No existe una página de alta de subcategoría (spec `web-app-shell`).

La creación de subcategoría SHALL permitirse bajo categorías propias y categorías del sistema, y NO bajo categorías de otro usuario, conservando las reglas de ownership existentes. Este requirement NO agrega edición de subcategoría: no existe hoy en web y no se introduce.

#### Scenario: Crear subcategoría abre un drawer desde el listado

- **WHEN** un usuario pulsa `Agregar` en `/settings/categories/[id]/subcategories`
- **THEN** se abre un drawer con el form de crear subcategoría sobre el listado, con `category_id` = `[id]` del path, sin navegar a otra URL
- **AND** el form conserva los mismos campos (`name`), con sus validaciones, field/form errors y estado de submitting

#### Scenario: Guardar cierra el drawer y refresca la lista de subcategorías

- **WHEN** el submit del drawer de subcategoría retorna `ok`
- **THEN** el drawer se cierra
- **AND** la lista de subcategorías refleja el alta sin recarga manual (vía `router.refresh()`)

#### Scenario: Ownership de creación de subcategoría preservado

- **WHEN** un usuario abre el drawer de crear subcategoría bajo una categoría propia o del sistema
- **THEN** la creación se permite con `user_id = auth.uid()` y `category_id` de la categoría
- **AND** bajo una categoría de otro usuario la acción de agregar no está disponible

## MODIFIED Requirements

### Requirement: La selección de ícono y color de una categoría es por picker (web)

En los paneles web de alta y edición de categorías propias, el `icon` y el `color` SHALL elegirse mediante controles de selección, no por entrada de texto libre:

- El `icon` SHALL elegirse desde una grilla curada de emojis (en un `Popover`), con una opción para dejarlo vacío ("Sin ícono"). El valor almacenado sigue siendo un string emoji.
- El `color` SHALL elegirse desde una paleta preset de swatches (cada uno con forma `#RRGGBB`, válida contra el schema) más un selector de color nativo para un color personalizado, con una opción para dejarlo vacío ("Sin color").

La selección NO SHALL cambiar el contrato de datos: `icon` se persiste como string y `color` como hex `#RRGGBB`; categorías existentes con cualquier valor previo siguen renderizando sin cambios.

#### Scenario: Elegir ícono desde la grilla

- **WHEN** el usuario abre el picker de ícono y toca un emoji de la grilla
- **THEN** el formulario adopta ese emoji como `icon` y cierra el popover

#### Scenario: Elegir color desde la paleta

- **WHEN** el usuario toca un swatch de la paleta
- **THEN** el formulario adopta ese hex como `color`

#### Scenario: Limpiar ícono o color

- **WHEN** el usuario usa "Sin ícono" o "Sin color"
- **THEN** el campo correspondiente queda vacío y la categoría se guarda con `icon`/`color` en `null`

## REMOVED Requirements

### Requirement: Visualización de categorías en Configuración

**Reason**: se borran las páginas `/settings/categories/new` y `/settings/categories/[id]/edit`, que el requirement conservaba como respaldo. Además, su escenario de cierre decía que cerrar con cambios no pregunta, lo que contradice el spec `unsaved-changes`.

**Migration**: el requirement «Las categorías se ven y se gestionan desde Configuración» conserva todo lo demás, sin las páginas y con el cierre alineado a `unsaved-changes`.

### Requirement: Creación de subcategoría en drawer desde Configuración (web)

**Reason**: se borra la página `/settings/categories/[id]/subcategories/new`, que el requirement conservaba como respaldo.

**Migration**: el requirement «Creación de subcategoría en un panel desde Configuración (web)» conserva todo lo demás.
