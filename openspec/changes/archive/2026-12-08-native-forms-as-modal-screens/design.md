## Context

Las diez pantallas ya son rutas de Expo Router, cada una dentro del stack de su sección: `transactions` (que incluye `recurring/new` y `[txId]/edit`), `accounts`, `cards` y `settings/categories`. Esos stacks cuelgan del `Tabs` de `(app)/_layout.tsx`, que dibuja un tab bar propio (`TabBar`) y, cuando corresponde, el aviso de materialización por encima de todo el navegador. Hoy todas usan `<Stack screenOptions={{ headerShown: false }} />` sin opciones por pantalla, así que todas se pushean de costado.

Tres hechos condicionan el enfoque:

- **Cómo se presenta un `modal` anidado en cada plataforma.** En iOS, `presentation: 'modal'` en un native stack lo presenta UIKit como `pageSheet` por encima de toda la ventana: tapa el tab bar y el aviso. En Android no hay hoja nativa: es una pantalla del mismo stack con animación de abajo hacia arriba. Por eso queda **dentro** del contenedor del tab, y el tab bar propio sigue a la vista salvo que la ruta figure como chromeless.
- **De dónde sale el inset superior.** `PageHeader` lo toma con `SafeAreaView edges={useHeaderEdges()}`. Esa función lee `TopInsetTakenContext` (`lib/top-inset.ts`), que ya existe para el caso «otro elemento ya ocupó el inset».
- **`formSheet` ya se descartó.** En Android dejaba la barra de estado encima del header (comentario en `components/ui/BottomSheet.tsx`). El usuario eligió `modal`.

## Goals / Non-Goals

**Goals:**

- Una sola declaración de «pantalla de crear o editar»: la del grupo `(forms)`.
- Ningún cambio en cómo funcionan las diez pantallas por dentro: `FormScreen` y el teclado quedan como están.

**Non-Goals:**

- Bloquear el cierre por deslizamiento cuando hay datos cargados.

## Decisions

### 1. Los formularios viven por encima de las pestañas, en su propio grupo

`app/(app)/` se divide en dos grupos:

- `(tabs)/`: el `Tabs` con su `TabBar` y el menú, y todas las secciones que se abren desde ellos (`dashboard`, `transactions`, `home`, `accounts`, `cards`, `settings`, `savings`, `menu`). Los archivos se movieron sin cambios por dentro, salvo sus imports relativos.
- `(forms)/`: las diez pantallas de crear o editar, con la misma ruta relativa que tenían (`(forms)/transactions/new.tsx`, `(forms)/accounts/[id]/edit.tsx`, …), en un `Stack` propio.

`(app)/_layout.tsx` pasa a ser un `Stack` con `(tabs)` declarado primero y `(forms)` con `options={FORM_MODAL_OPTIONS}` (`presentation: 'modal'`). `unstable_settings.initialRouteName = '(tabs)'` asegura que un formulario abierto por link tenga las pestañas debajo. Los grupos no forman parte de la URL, así que `/transactions/new` y cualquier `href` con `/(app)/…` siguen resolviendo igual: Expo Router trata cada grupo como un segmento opcional.

**Por qué, y por qué no la primera versión.** La primera versión declaraba el modal dentro del stack de cada sección y descartaba esta reorganización por grande. En la QA apareció lo que eso no cubría: el «+» de Inicio abre `/transactions/new`, que vivía en el stack de Movimientos. Si ese stack todavía no estaba montado, el formulario quedaba como **su primera pantalla**, y la primera pantalla de un stack no puede presentarse sobre nada: se mostraba a pantalla completa y la app cambiaba de pestaña por detrás. Es el estándar que documenta Expo Router para modales: un stack por encima de las pestañas.

Efectos:

- El formulario sube igual desde cualquier lugar, y cerrarlo devuelve a esa pantalla sin cambiar de pestaña.
- En Android el modal cubre la ventana entera, tab bar incluido. `TabBar` ya no necesita listar formularios como chromeless.
- Una pantalla nueva de crear o editar se agrega en `(forms)/` y no declara nada: la presentación es del grupo.
- `PreferencesProvider`, `RecurrenceMaterializationProvider` y el aviso de materialización siguen en `(app)/_layout.tsx`, por encima de los dos grupos, así que los formularios los siguen teniendo.

### 2. El encabezado mide su inset superior; no se lo fuerza

La primera versión envolvía las pantallas modales de iOS en `TopInsetTakenProvider` para que `PageHeader` no sumara el inset, dando por hecho que siempre serían hoja. Cuando el formulario terminó a pantalla completa (decisión 1), el «← Volver» quedó debajo de la hora y no se podía tocar.

Ahora no se envuelve nada. `PageHeader` usa el `SafeAreaView` nativo, que mide el inset **del lugar donde la vista está realmente**: dentro de la hoja de iOS da 0 arriba, y a pantalla completa da la altura de la barra de estado. Es correcto en los dos casos sin saber cuál es. `TopInsetTakenProvider` queda solo para su uso original: el aviso de materialización.

### 3. Al guardar, los formularios que van a otra pantalla primero se cierran

La mayoría cierra con `router.back()`, que en un formulario de `(forms)` cierra el modal. Dos casos llevan a otra pantalla:

- «Nueva cuenta» abre el detalle de la cuenta creada. Ahora hace `router.back()` y después `router.push` del detalle. Un `replace` reemplazaría toda la capa del modal.
- Eliminar una tarjeta desde su edición vuelve a la lista. Ahora usa `router.dismissTo('/(app)/cards')`, que cierra el modal y el detalle de la tarjeta borrada, sin apilar una segunda lista.

Las pantallas de categoría ya cierran con `router.back()` (o con su propio `onSuccess`).

### 4. El enlace de salida del encabezado cierra la pantalla, no navega a otra

Siete de las diez pantallas declaran `backLink` sin `onBackPress`, así que `PageHeader` usa un `<Link href>`. En un stack, ese enlace **apila** la pantalla de destino en lugar de volver. Con el formulario presentado desde abajo, tocar «← Cuentas» dejaría una Cuentas nueva encima de la hoja abierta.

Por eso las diez pantallas cierran con un mismo manejador, exportado desde `components/layout/form-modal-options.tsx` (`useCloseForm(fallbackHref)`): si hay a dónde volver, `router.back()`; si no (la pantalla se abrió desde un deep link), `router.replace(fallbackHref)`. Es el mismo patrón que ya usan a mano `[txId]/edit` y `recurring/new`, que pasan a usar el manejador compartido. `FormScreen` y `PageHeader` no cambian: la pantalla pasa `onBackPress`, que ya existe.

Lo que pasa después de guardar está en la decisión 3.

## Risks / Trade-offs

- **[Riesgo] Cerrar sin querer al deslizar hacia abajo en iOS.** La hoja nativa también se cierra al deslizar hacia abajo desde la parte de arriba del contenido. → Mitigación: UIKit solo cierra cuando el scroll interno ya está en el tope, así que el riesgo es el mismo de cualquier app de iOS. Lo cargado se pierde, igual que hoy con «Volver». Si aparece como problema real, el seguimiento es una confirmación de descarte, fuera de este cambio.
- **[Riesgo] `router.back()` después de guardar.** Las pantallas que cierran con `router.back()` siguen funcionando: en un native stack, cerrar un modal es sacarlo de la pila. → Mitigación: si alguna cierra con `router.replace` o `router.push`, conviene detectarlo antes de la QA. Se revisa en la tarea de QA por pantalla.
- **[Decisión tomada en la QA] El enlace de salida dice «← Volver».** En la primera versión conservaba el destino fijo («← Movimientos»), que mentía cuando la hoja se abría desde otro lado (el «+» de Inicio). `useFormExit(fallbackHref)`, en el mismo módulo, devuelve el `backLink` con `common.back` y el cierre, así ninguna pantalla vuelve a tipear la etiqueta. La web conserva sus etiquetas: allí los formularios son páginas con un destino real.
- **[Riesgo] Ruteo de `/transactions/new` contra `/transactions/[txId]`.** Ahora viven en grupos distintos. Expo Router ordena las rutas por especificidad en todo el árbol, así que la estática gana. Se valida en la QA abriendo el alta desde las tres entradas.
