## MODIFIED Requirements

### Requirement: El usuario puede crear categorías propias

Un usuario autenticado SHALL poder crear categorías personalizadas de tipo `expense`, `income`, o `both`. Las categorías propias conviven con las del sistema en el selector de categorías.

Una categoría propia tiene: nombre (1–60 caracteres), tipo, ícono opcional, color opcional. El `canonical_name` es asignado por el sistema.

#### Scenario: Creación exitosa de categoría propia

- **WHEN** un usuario envía nombre "Mascotas", tipo "expense", sin ícono ni color
- **THEN** el sistema crea la categoría con `user_id = public.current_user_id()`, `canonical_name = "mascotas"`, `is_active = true`
- **AND** la categoría aparece en el catálogo del usuario junto a las del sistema

#### Scenario: Nombre de categoría vacío o inválido

- **WHEN** un usuario envía un nombre con menos de 1 carácter o más de 60
- **THEN** la operación es rechazada con un error de validación descriptivo

---

### Requirement: El usuario puede crear subcategorías

Un usuario SHALL poder crear subcategorías bajo cualquier categoría activa (del sistema o propia). Las subcategorías propias tienen `user_id = public.current_user_id()`. Las subcategorías del sistema tienen `user_id = NULL`.

Una subcategoría siempre pertenece a exactamente una categoría padre. No hay subcategorías anidadas.

#### Scenario: Creación de subcategoría bajo categoría del sistema

- **WHEN** un usuario crea la subcategoría "Verdulería" bajo la categoría del sistema "Comida"
- **THEN** el sistema crea la subcategoría con `user_id = public.current_user_id()`, `category_id = <comida_id>`
- **AND** la subcategoría aparece disponible al seleccionar "Comida"

#### Scenario: canonical_name de subcategoría único dentro de su categoría

- **WHEN** un usuario intenta crear dos subcategorías con el mismo nombre bajo la misma categoría
- **THEN** la segunda operación falla con error de unicidad en `(category_id, canonical_name)`

---

### Requirement: Alta de subcategoría propia en mobile (mobile)

`apps/mobile` SHALL permitir crear una subcategoría propia bajo una categoría existente (sistema o propia) desde la **pantalla pusheada** `/(app)/settings/categories/[id]/subcategories/new`, navegada desde la acción "Agregar" del header del listado de subcategorías. El insert SHALL setear `user_id = public.current_user_id()` y `category_id = [id]`. La validación SHALL usar `createSubcategorySchema` de `@grana/validation`.

La pantalla SHALL usar `FormScreen`, con el mismo chrome que el resto de los formularios mobile. El back físico de Android y el gesto de back de iOS SHALL popear la pantalla sin guardar. No existe edición de subcategoría y este change NO la agrega.

Misma divergencia deliberada respecto de web que en el alta de categoría.

#### Scenario: Subcategoría bajo categoría sistema desde mobile

- **WHEN** un usuario navega a la pantalla de crear subcategoría desde la lista de subcategorías de la categoría sistema "Comida" y crea "Verdulería"
- **THEN** el insert tiene `user_id = public.current_user_id()`, `category_id = <comida_id>`
- **AND** la pantalla se popea y la subcategoría aparece en la lista de subcategorías de "Comida"

#### Scenario: Colisión de subcategoría desde mobile

- **WHEN** un usuario intenta crear dos subcategorías con el mismo `canonical_name` bajo la misma categoría
- **THEN** el segundo insert falla con Postgres `23505`
- **AND** el form muestra un mensaje i18n indicando duplicado y la pantalla permanece abierta

### Requirement: Creación de subcategoría en drawer desde Configuración (web)

`apps/web` SHALL ofrecer la creación de subcategorías desde el listado de subcategorías (`/settings/categories/[id]/subcategories`) en un drawer modal disparado por la acción `Agregar`, sin navegar a `/settings/categories/[id]/subcategories/new`. El drawer monta el form de crear subcategoría (`variant="drawer"`) con el `category_id` tomado del path. La page `/settings/categories/[id]/subcategories/new` SHALL conservarse como fallback no-JS / deep-link, montando el form en `variant="page"`.

La creación de subcategoría SHALL permitirse bajo categorías propias y categorías del sistema, y NO bajo categorías de otro usuario, conservando las reglas de ownership existentes. Este requirement NO agrega edición de subcategoría: no existe hoy en web y no se introduce.

#### Scenario: Crear subcategoría abre un drawer desde el listado

- **WHEN** un usuario pulsa `Agregar` en `/settings/categories/[id]/subcategories`
- **THEN** se abre un drawer con el form de crear subcategoría sobre el listado, con `category_id` = `[id]` del path, sin navegar a otra URL
- **AND** el form conserva los mismos campos (`name`), validaciones, field/form errors y estado de submitting que la page actual

#### Scenario: Guardar cierra el drawer y refresca la lista de subcategorías

- **WHEN** el submit del drawer de subcategoría retorna `ok`
- **THEN** el drawer se cierra
- **AND** la lista de subcategorías refleja el alta sin recarga manual (vía `router.refresh()`)

#### Scenario: Ownership de creación de subcategoría preservado

- **WHEN** un usuario abre el drawer de crear subcategoría bajo una categoría propia o del sistema
- **THEN** la creación se permite con `user_id = public.current_user_id()` y `category_id` de la categoría
- **AND** bajo una categoría de otro usuario la acción de agregar no está disponible

#### Scenario: La page dedicada de subcategoría sigue como fallback

- **WHEN** un usuario abre directamente `/settings/categories/[id]/subcategories/new` (deep-link o sin JS)
- **THEN** la page monta el form de crear subcategoría en `variant="page"` con su comportamiento actual

### Requirement: Crear categoría propia en mobile (mobile)

Sucede a la antigua "Alta de categoría propia en mobile (mobile)", que fijaba esta misma capacidad sobre un bottom-sheet (`components/ui/Drawer`); el cambio de superficie se archivó en `2026-08-02-mobile-keyboard-avoidance`.

`apps/mobile` SHALL permitir crear una categoría propia desde la **pantalla pusheada** `/(app)/settings/categories/new`, navegada desde la acción "Agregar" del header del listado. El formulario SHALL validar con `createCategorySchema` de `@grana/validation` antes de invocar el insert en la base. Al éxito, la pantalla se popea y la lista de categorías refleja la nueva categoría (el listado refetchea on focus).

La pantalla SHALL usar el shell de formulario del app shell (`FormScreen`, ver capability `mobile-app-shell`), de modo que presente el mismo chrome que cualquier otra pantalla de formulario mobile: banda navy de `PageHeader` con título y back-link, y compensación de teclado. NO SHALL renderizar un header ad-hoc ni un botón de cierre propio.

**Divergencia deliberada respecto de web**: `apps/web` conserva el drawer modal (alineado con `accounts` y `cards`), donde el patrón funciona porque el drawer es un panel lateral sobre contenido visible. En un teléfono ese drawer ocupa el 100% del ancho, con lo cual deja de leerse como panel y pasa a ser una pantalla completa — pero sin las affordances de navegación de una: sin gesto de back en iOS, sin back físico de Android popeando, y con el cierre dependiendo de un único botón X. Cuando ese botón no responde, el usuario queda encerrado en el formulario. La pantalla pusheada elimina la clase de bug entera en vez de parchearla.

#### Scenario: Creación exitosa desde mobile

- **WHEN** un usuario navega a la pantalla de crear categoría desde la lista y la envía con nombre "Mascotas", tipo "expense"
- **THEN** el cliente de datos mobile inserta la categoría con `user_id = public.current_user_id()`, `canonical_name = "mascotas"`, `is_active = true`
- **AND** la pantalla se popea y la nueva categoría aparece en la lista

#### Scenario: Colisión de nombre desde mobile

- **WHEN** un usuario intenta crear una segunda categoría con `canonical_name = "mascotas"`
- **THEN** el insert falla con Postgres `23505`
- **AND** el form muestra un mensaje i18n indicando que ya existe una categoría con ese nombre, y la pantalla permanece abierta

#### Scenario: Validación de nombre vacío desde mobile

- **WHEN** un usuario envía el form con nombre vacío
- **THEN** la validación Yup falla antes de tocar la base
- **AND** el form muestra el error de validación localizado y la pantalla permanece abierta

#### Scenario: La pantalla de alta usa el chrome estándar de formulario

- **WHEN** un usuario abre la pantalla de crear categoría
- **THEN** ve la banda navy de `PageHeader` con el título y un back-link "← Categorías", igual que el alta de movimiento
- **AND** NO ve un header blanco con un botón X de cierre

#### Scenario: Back de Android vuelve al listado

- **WHEN** la pantalla de crear categoría está abierta y el usuario presiona el back físico de Android (o el gesto de back en iOS)
- **THEN** la pantalla se popea sin crear nada
- **AND** la app vuelve a `/(app)/settings/categories`

### Requirement: Una categoría puede pertenecer al hogar

Además de las categorías del sistema (`user_id IS NULL`) y las propias (`user_id = public.current_user_id()`), el sistema SHALL admitir categorías **del hogar**: una categoría con `household_id` apuntando a un hogar activo del que su creador es miembro. Una categoría del hogar conserva `user_id` (quién la creó) y SHALL ser **visible, seleccionable y editable por todos los miembros** de ese hogar, tanto para movimientos compartidos como para movimientos propios de cada miembro.

Las tres formas de propiedad son excluyentes y SHALL estar garantizadas en la base: del sistema (`user_id IS NULL`, `household_id IS NULL`), propia (`user_id` presente, `household_id IS NULL`) o del hogar (`user_id` presente, `household_id` presente). Una categoría del hogar NO SHALL tener `user_id IS NULL`, porque "del sistema" se reconoce por esa columna y sus nombres se traducen por `canonical_name`.

La unicidad de `canonical_name` SHALL evaluarse por alcance: entre las del sistema, entre las propias de un usuario, y entre las del hogar de un mismo hogar. Un miembro PUEDE tener una categoría propia y el hogar una del hogar con el mismo nombre; las superficies que las listan SHALL distinguirlas con la marca "Hogar".

Las subcategorías siguen la misma regla: una subcategoría de una categoría del hogar SHALL ser del mismo hogar (la base lo garantiza al insertar o mover), y un miembro PUEDE crear subcategorías del hogar bajo una categoría del sistema, para que "Comida > Verdulería" sea legible por los dos miembros cuando se usa en un compartido.

Una categoría propia SHALL poder pasar al hogar por decisión de su dueño. El camino inverso, del hogar a propia, NO SHALL ofrecerse: otros miembros pueden tener movimientos apuntando a ella.

#### Scenario: Un miembro ve y usa la categoría del hogar que creó el otro

- **WHEN** Cristian crea la categoría del hogar "Hogar - La Foresta" y Julieta abre el selector de categoría de un movimiento nuevo, propio o compartido
- **THEN** "Hogar - La Foresta" aparece en el selector con la marca "Hogar"
- **AND** Julieta puede seleccionarla y guardar el movimiento

#### Scenario: Cualquier miembro edita una categoría del hogar

- **WHEN** Julieta edita el nombre, ícono o color de una categoría del hogar creada por Cristian
- **THEN** la operación se acepta y el cambio lo ven los dos miembros

#### Scenario: Un no-miembro no ve las categorías del hogar

- **WHEN** un usuario que no pertenece al hogar consulta `categories`
- **THEN** no recibe ninguna categoría con ese `household_id`

#### Scenario: Una categoría del hogar nunca es "del sistema"

- **WHEN** se intenta insertar una categoría con `household_id` presente y `user_id IS NULL`
- **THEN** la base rechaza la operación

#### Scenario: Unicidad por alcance

- **WHEN** Julieta tiene la categoría propia "Hogar" y crea la categoría del hogar "Hogar"
- **THEN** la segunda se acepta
- **AND** en Configuración y en el selector las dos se muestran, y la del hogar lleva la marca "Hogar"

#### Scenario: Una subcategoría de una categoría del hogar es del hogar

- **WHEN** un miembro crea la subcategoría "Expensas" bajo la categoría del hogar "Hogar - La Foresta"
- **THEN** la subcategoría queda con el mismo `household_id` que su categoría
- **AND** el otro miembro la ve y la puede seleccionar

#### Scenario: Pasar una categoría propia al hogar

- **WHEN** el dueño de una categoría propia la marca como del hogar desde Configuración
- **THEN** la categoría y sus subcategorías propias pasan al hogar
- **AND** los movimientos que ya la usaban siguen apuntando a ella, ahora legibles por los dos miembros

#### Scenario: No se ofrece volver una categoría del hogar a propia

- **WHEN** un miembro edita una categoría del hogar
- **THEN** la pantalla no ofrece convertirla en propia
