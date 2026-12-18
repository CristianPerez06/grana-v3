## MODIFIED Requirements

### Requirement: Cada pantalla nativa se presenta según lo que la persona hace en ella

En `apps/mobile`, la forma en que una pantalla entra y sale SHALL depender de lo que la persona hace en ella, con tres casos:

1. **Ver detalle**: la pantalla muestra más información de algo que ya estaba en la pantalla anterior (de la lista de movimientos a un movimiento, de Cuentas a una cuenta). SHALL entrar **de costado** y ofrecer una salida hacia atrás.
2. **Crear o editar**: una tarea cerrada con su propio «Guardar» que, al terminar, devuelve a la persona a donde estaba. SHALL **subir desde abajo** como pantalla presentada encima de la actual:
   - en **iOS**, como la hoja nativa del sistema: casi pantalla completa, con una franja superior donde se ve la pantalla anterior, y cierre deslizando hacia abajo;
   - en **Android**, ocupando la pantalla completa, con cierre por el «Volver» del sistema.
3. **Pregunta corta que devuelve un valor a la pantalla actual** (elegir una opción, filtrar, el menú, una acción de un solo campo): SHALL ser un panel desde abajo que mide lo que mide su contenido (`BottomSheet`), no una pantalla.

El enlace de salida del encabezado de una pantalla de crear o editar SHALL decir «Volver» (`common.back`), nunca el nombre de un destino: la misma pantalla se abre desde lugares distintos, y el enlace cierra la pantalla en lugar de navegar a otra.

Una pantalla de crear o editar SHALL seguir siendo una ruta. Se puede abrir desde cualquier lugar de la app con sus parámetros, conserva su contenido, sus campos y su protección contra el teclado (requirement «Ninguna superficie con campos de texto queda tapada por el teclado»), y cerrarla devuelve a la pantalla desde la que se abrió. Cerrarla sin guardar (deslizando en iOS, con «Volver» del sistema o con el enlace de salida del encabezado) SHALL seguir la regla de la capability `unsaved-changes`: si la persona no cambió nada, se cierra directo; si hay cambios sin guardar, la pantalla no se cierra y pregunta antes de descartarlos.

Las pantallas de crear o editar que hoy existen y quedan alcanzadas son estas diez:

- `/activity/new`
- `/activity/[txId]/edit`
- `/activity/recurring/new`
- `/accounts/new`
- `/accounts/[id]/edit`
- `/cards/new`
- `/cards/[id]/edit`
- `/settings/categories/new`
- `/settings/categories/[id]/edit`
- `/settings/categories/[id]/subcategories/new`

Cada una SHALL presentarse igual sin importar desde qué sección se abra (el «+» de Inicio, el detalle de una tarjeta, la lista de su propia sección): sube por encima de la pantalla actual y, al cerrarse, deja a la persona en esa misma pantalla, sin cambiar de pestaña por detrás. Para eso las pantallas de crear o editar viven en un grupo propio (`app/(app)/(forms)/`), presentado por encima de toda la capa de pestañas (`app/(app)/(tabs)/`), y no dentro del stack de su sección: dentro de una sección, una pantalla abierta desde otra pestaña quedaba como primera pantalla de esa sección y se mostraba a pantalla completa, sin nada sobre lo que subir.

Ninguna de ellas SHALL mostrar el tab bar, ni siquiera con el teclado cerrado.

Toda pantalla nueva de crear o editar SHALL seguir el caso 2. Los formularios pusheados que existían antes de este requirement y no están en la lista (pago de resumen, liquidación, monedas de una cuenta, subpantallas de Compartido) conservan su presentación hasta que se los revise.

La web no adopta esta regla. Allí el formulario de movimientos es un `Drawer` lateral en escritorio y un panel desde abajo en la web en el celular, y los demás formularios son páginas. Es una divergencia impuesta por la plataforma: el navegador no tiene una presentación modal de rutas equivalente a la del sistema operativo.

#### Scenario: Crear un movimiento en iOS sube como hoja y se cierra deslizando

- **WHEN** una persona toca «agregar movimiento» en un iPhone
- **THEN** el formulario sube desde abajo como hoja nativa, con una franja superior donde se ve la pantalla anterior
- **AND** si no cargó nada, al deslizar la hoja hacia abajo la hoja se cierra, la persona vuelve a la pantalla anterior y no se guarda nada
- **AND** si cargó algo, al deslizarla la hoja vuelve a su lugar y pregunta antes de descartarlo

#### Scenario: Crear un movimiento en Android sube a pantalla completa y se cierra con Volver

- **WHEN** una persona toca «agregar movimiento» en un teléfono Android
- **THEN** el formulario sube desde abajo y ocupa la pantalla completa
- **AND** si no cargó nada, al presionar el «Volver» del sistema el formulario se cierra, la persona vuelve a la pantalla anterior y no se guarda nada
- **AND** si cargó algo, el «Volver» del sistema no cierra el formulario y pregunta antes de descartarlo

#### Scenario: Guardar devuelve a la pantalla de origen

- **WHEN** una persona abre «editar cuenta» desde el detalle de esa cuenta y guarda
- **THEN** el formulario se cierra bajando
- **AND** la persona queda en el detalle de la cuenta, con los datos actualizados

#### Scenario: El enlace de salida del encabezado cierra la pantalla

- **WHEN** una persona abre «nueva cuenta» desde la lista de Cuentas y, sin haber cargado nada, toca «← Volver» en el encabezado
- **THEN** la pantalla se cierra bajando y la persona queda en la lista de Cuentas desde la que la abrió
- **AND** no queda una segunda lista de Cuentas apilada encima del formulario ni debajo de él

#### Scenario: El enlace de salida dice «Volver» aunque la pantalla se abra desde otra sección

- **WHEN** una persona toca «+» en Inicio para cargar un movimiento
- **THEN** el encabezado del formulario muestra «← Volver», no «← Actividad»
- **AND** al tocarlo, el formulario se cierra y la persona vuelve a Inicio

#### Scenario: Desde Inicio el formulario sube igual que desde Actividad

- **WHEN** una persona toca «+» en Inicio en un iPhone, sin haber abierto antes la pestaña Actividad
- **THEN** el formulario sube desde abajo como hoja, con Inicio visible en la franja superior
- **AND** al cerrarlo, la persona sigue en Inicio y la pestaña activa sigue siendo Inicio

#### Scenario: Ver un detalle sigue entrando de costado

- **WHEN** una persona toca un movimiento de la lista de Actividad
- **THEN** el detalle del movimiento entra de costado, no desde abajo

#### Scenario: Elegir una opción dentro de un formulario es un panel, no una pantalla

- **WHEN** una persona, dentro del formulario de movimiento, toca el campo de categoría
- **THEN** se abre un panel desde abajo con las categorías, encima del formulario
- **AND** al elegir una, el panel se cierra y el formulario muestra la categoría elegida, sin haber cambiado de pantalla

#### Scenario: Ninguna pantalla de crear o editar muestra el tab bar

- **WHEN** una persona abre la edición de un movimiento o una recurrencia nueva desde el tab Actividad
- **THEN** el tab bar no se ve en ningún momento, con el teclado abierto o cerrado

#### Scenario: Abrir el alta de movimiento desde otra sección

- **WHEN** una persona toca «registrar compra» en el detalle de una tarjeta
- **THEN** el alta de movimiento sube desde abajo con la tarjeta ya elegida
- **AND** al cerrarla, vuelve al detalle de la tarjeta

#### Scenario: El teclado no tapa campos dentro de una pantalla que subió desde abajo

- **WHEN** una persona enfoca el último campo de cualquiera de las diez pantallas, en iOS o en Android
- **THEN** el campo enfocado y el botón de guardar quedan visibles por encima del teclado
