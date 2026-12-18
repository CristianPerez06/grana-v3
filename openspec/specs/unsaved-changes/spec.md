# unsaved-changes Specification

## Purpose

Que ningún formulario de crear o editar tire lo que la persona cargó sin preguntarle. Define qué formularios preguntan antes de descartar cambios sin guardar, por qué caminos de cierre, cómo se ve la pregunta en la web y en la app nativa, qué queda afuera y el chequeo automático que impide olvidar la regla en un formulario nuevo.

## Requirements

### Requirement: Un formulario de crear o editar pregunta antes de descartar cambios sin guardar

Todo formulario de crear o editar SHALL saber si tiene **cambios sin guardar**: si algún dato que la persona puede cambiar difiere del que tenía cuando el formulario se abrió. Cambiar un dato y volverlo a su valor original NO SHALL contar como cambio.

Cerrar el formulario con cambios sin guardar SHALL pedir confirmación antes de descartarlos. Cerrarlo sin cambios NO SHALL preguntar: se cierra directo. Guardar con éxito NO SHALL preguntar, porque ya no hay nada que perder.

La confirmación SHALL ofrecer dos respuestas:

- **Seguir editando**: deja el formulario abierto, con todo lo cargado intacto.
- **Descartar**: cierra el formulario y pierde los cambios.

Seguir editando SHALL ser la opción segura: la que queda elegida cuando aparece la pregunta, y la que vale si la persona la cierra sin contestar.

La pregunta SHALL aparecer por **todos** los caminos de cierre, no solo por el botón:

- **Web:** la ✕ del formulario, su «Cancelar», el click en el fondo oscuro y la tecla `Esc`. En el celular, el panel es una hoja desde abajo y el fondo oscuro queda arriba: tocarlo cuenta igual. También los atajos del formulario que llevan a otra pantalla, como «Agregar nueva cuenta» en «Registrar movimiento»: la app SHALL esperar la respuesta antes de cambiar de pantalla.
- **App nativa, pantalla de crear o editar:** deslizar la hoja hacia abajo (iOS), el «Volver» del sistema (Android) y el enlace «Volver» del encabezado. Mientras haya cambios, deslizar la hoja SHALL devolverla a su lugar y mostrar la pregunta, en lugar de cerrarla.
- **App nativa, panel:** tocar el fondo oscuro, el «Volver» del sistema (Android) y el botón de cierre del propio formulario.

Descartar SHALL perder lo cargado de verdad: abrir el formulario otra vez lo muestra como la primera vez, vacío en un alta y con los datos guardados en una edición.

#### Scenario: Cerrar sin cambios no pregunta

- **WHEN** la persona abre «Agregá una tarjeta», no toca nada y lo cierra por cualquier camino
- **THEN** el panel se cierra directo, sin ninguna pregunta

#### Scenario: Tocar el fondo oscuro con cambios pregunta (web)

- **WHEN** la persona elige un banco en «Agregá una tarjeta» y toca el fondo oscuro detrás del panel
- **THEN** el panel sigue abierto y aparece «¿Descartar los cambios?»

#### Scenario: Cada camino de cierre pregunta (web)

- **WHEN** la persona escribió algo en un formulario de un panel y lo cierra con la ✕, con «Cancelar» o con `Esc`
- **THEN** en los tres casos aparece la misma pregunta antes de cerrar

#### Scenario: Un atajo que lleva a otra pantalla espera la respuesta (web)

- **WHEN** la persona escribió un monto en «Registrar movimiento» y toca «Agregar nueva cuenta»
- **THEN** aparece la pregunta y la app no cambia de pantalla
- **AND** si elige «Descartar», el panel se cierra y recién entonces la app va a Cuentas, con «Nueva cuenta» abierto
- **AND** si elige «Seguir editando», el formulario sigue abierto con el monto escrito, en la misma pantalla

#### Scenario: Un atajo sin cambios va directo (web)

- **WHEN** la persona abre «Registrar movimiento», no toca nada y toca «Agregar nueva cuenta»
- **THEN** el panel se cierra y la app va a Cuentas, con «Nueva cuenta» abierto, sin ninguna pregunta

#### Scenario: Deslizar la hoja con cambios pregunta (mobile)

- **WHEN** la persona escribió un nombre en «Nueva categoría», en un iPhone, y desliza la hoja hacia abajo
- **THEN** la hoja vuelve a su lugar y aparece la pregunta
- **AND** el formulario conserva el nombre escrito

#### Scenario: El «Volver» del sistema con cambios pregunta (mobile)

- **WHEN** la persona cambió el monto en la edición de un movimiento, en un teléfono Android, y presiona el «Volver» del sistema
- **THEN** la pantalla no se cierra y aparece la pregunta

#### Scenario: Seguir editando deja todo como estaba

- **WHEN** aparece la pregunta y la persona elige «Seguir editando», o cierra la pregunta sin contestar
- **THEN** el formulario sigue abierto, con todo lo que había cargado

#### Scenario: Descartar cierra y pierde los cambios

- **WHEN** aparece la pregunta y la persona elige «Descartar»
- **THEN** el formulario se cierra
- **AND** al abrirlo otra vez se muestra vacío en un alta, o con los datos guardados en una edición

#### Scenario: Guardar no pregunta

- **WHEN** la persona completa «Nueva cuenta» y toca «Guardar»
- **THEN** la cuenta se crea y el formulario se cierra sin ninguna pregunta

### Requirement: La pregunta es la misma en toda la app

La confirmación SHALL decir lo mismo en las dos apps y en todos los formularios: el título «¿Descartar los cambios?», un texto que avisa que hay cambios sin guardar y que cerrar ahora los pierde, y las respuestas «Seguir editando» y «Descartar». El texto SHALL vivir una sola vez en los catálogos de idioma y NO SHALL nombrar un formulario en particular.

- **Web:** SHALL ser la ventana propia de Grana, dibujada dentro del panel que pregunta, sobre el oscurecido común de la app. NO SHALL usarse la ventana del navegador (`window.confirm`).
- **App nativa:** SHALL ser el aviso del sistema operativo, con «Descartar» marcado como acción destructiva. Es una divergencia impuesta por la plataforma: el aviso del sistema es la forma en que una app de celular hace esta pregunta.

#### Scenario: La web pregunta con la ventana de Grana (web)

- **WHEN** la persona cierra «Editar cuenta» con un nombre cambiado
- **THEN** la pregunta aparece dentro del panel, con el estilo de Grana
- **AND** no aparece la ventana del navegador

#### Scenario: La app nativa pregunta con el aviso del sistema (mobile)

- **WHEN** la persona cierra «Editar tarjeta» con un límite cambiado
- **THEN** aparece el aviso del sistema con «Seguir editando» y «Descartar», y «Descartar» se ve como acción destructiva

#### Scenario: El texto no nombra el formulario

- **WHEN** la persona cierra con cambios «Nueva categoría» y, después, «Nueva recurrencia»
- **THEN** las dos preguntas dicen exactamente lo mismo

### Requirement: Todo formulario de crear o editar cumple la regla

La regla SHALL valer para todo formulario en el que la persona crea algo nuevo o edita algo existente. Hoy son estos:

| Formulario | Web | App nativa |
| --- | --- | --- |
| Alta y edición de movimiento | panel | pantalla |
| Alta y edición de tarjeta | panel | pantalla |
| Alta y edición de cuenta | panel, desde la lista y desde el detalle | pantalla |
| Alta de recurrencia | panel | pantalla |
| Edición de recurrencia | panel | panel |
| Alta y edición de categoría | panel | pantalla |
| Alta de subcategoría | panel | pantalla |

Todo formulario nuevo de crear o editar SHALL cumplir la regla desde el primer día. En la app nativa, una pantalla de crear o editar vive en el grupo de formularios (capability `mobile-app-shell`); en la web, se abre en un panel y nunca en una página (capability `web-app-shell`).

Quedan afuera las **preguntas cortas**: elegir una opción, filtrar, confirmar una acción o cambiar un único dato. Perder una de esas respuestas cuesta un toque, y preguntar ahí molestaría más de lo que protege. Hoy son: el selector de mes del inicio, la lista para vincular un movimiento con una recurrencia, el nombre del hogar, el reparto por defecto del hogar, saldar una deuda del hogar, las acciones de Ahorro e inversión, las fechas de un resumen, el pago por adelantado de una recurrencia, los filtros de movimientos y los selectores de banco.

#### Scenario: Un formulario que antes no preguntaba ahora pregunta

- **WHEN** la persona completa el monto en «Nueva recurrencia», en la web, y toca la ✕
- **THEN** aparece la pregunta antes de cerrar

#### Scenario: Una pregunta corta no pregunta

- **WHEN** la persona cambia el nombre del hogar en su panel y lo cierra sin guardar
- **THEN** el panel se cierra sin preguntar

### Requirement: Un chequeo automático impide olvidar la regla

Cada app SHALL tener una prueba que recorra su código y falle cuando un formulario de crear o editar no usa la protección compartida de esa app (`useDiscardGuard` en la web; `useScreenDiscardGuard` en las pantallas y `useDiscardGuard` en los paneles de la app nativa):

- **App nativa:** toda pantalla del grupo de formularios SHALL usar la protección, directamente o en el formulario que muestra.
- **Web y app nativa:** todo panel (`Drawer` en las dos apps, y también `BottomSheet` en la nativa) SHALL usar la protección o figurar en la lista de excepciones de la prueba, con el motivo por el que es una pregunta corta.

Los primitivos de interfaz de cada app (`components/ui/`) no se revisan como paneles: son los paneles mismos y los selectores armados con ellos, que viven dentro de los formularios.

La lista de excepciones SHALL coincidir con el código: una entrada que ya no corresponde a ningún panel, o que corresponde a uno que sí usa la protección, también hace fallar la prueba. Así la lista no acumula excepciones viejas.

En la web, la misma prueba SHALL fallar cuando un formulario que se muestra en un panel cambia de pantalla por su cuenta: solo puede hacerlo después de guardar, o pidiéndoselo al panel que lo contiene, que primero pregunta si hay cambios sin guardar.

#### Scenario: Una pantalla nueva sin protección hace fallar la prueba (mobile)

- **WHEN** un desarrollador agrega una pantalla al grupo de formularios y no usa la protección
- **THEN** la prueba falla y nombra esa pantalla

#### Scenario: Un panel nuevo sin protección hace fallar la prueba (web)

- **WHEN** un desarrollador agrega un panel con un formulario y no usa la protección
- **THEN** la prueba falla y nombra el archivo
- **AND** vuelve a pasar cuando el panel usa la protección, o cuando figura en la lista de excepciones con su motivo

#### Scenario: Un atajo que cambia de pantalla sin esperar hace fallar la prueba (web)

- **WHEN** un desarrollador agrega a un formulario de panel un botón que cierra el panel y cambia de pantalla en el mismo toque
- **THEN** la prueba falla y nombra el archivo y la línea
- **AND** vuelve a pasar cuando el cambio de pantalla se le pide al panel, que espera la respuesta

#### Scenario: Una excepción que sobra hace fallar la prueba

- **WHEN** un panel de la lista de excepciones pasa a usar la protección, o se borra
- **THEN** la prueba falla hasta que se saca su entrada de la lista
