## Context

El formulario de movimientos de la web ya resuelve el problema: el panel que lo contiene es el único lugar por donde pasan todos los cierres (Radix manda `Esc` y el click en el fondo oscuro al mismo `onClose` que usan la ✕ y «Cancelar»), y ahí se pregunta. El formulario solo avisa si tiene cambios (`onDirtyChange`). Las piezas son `useDiscardGuard` y `DiscardChangesDialog`, hoy en `apps/web/app/(app)/activity/_components/`.

Los paneles de tarjeta y cuenta hacen lo contrario: la pregunta vive dentro del formulario (`window.confirm` en su ✕ y su «Cancelar»), y el cierre del panel no pasa por ahí. Recurrencias y categorías no preguntan nunca.

En la app nativa, las pantallas de crear o editar son rutas del grupo `(forms)`, presentadas como modal sobre las pestañas. `expo-router` 57 trae su propia copia de React Navigation, expuesta en `expo-router/react-navigation`, que incluye `usePreventRemove`.

## Goals / Non-Goals

**Goals:**

- Una sola pieza por plataforma y por forma de presentar el formulario, para que sumar un formulario nuevo sea agregar una línea y no rehacer la lógica.
- Que el chequeo automático detecte el olvido, que es el defecto real de hoy.

**Non-Goals:**

- Frenar la navegación del navegador en las páginas completas de la web.
- Compartir la lógica de «tiene cambios» entre web y nativo: cada formulario compara sus propios campos.

## Decisions

### 1. Quien contiene el formulario decide; el formulario solo avisa

Vale para los paneles de las dos apps. El que contiene el panel envuelve su cierre con la protección, se la pasa al panel y al formulario como `onClose`, y recibe `onDirtyChange` del formulario. Es el modelo que ya funciona en movimientos: un solo lugar cubre todos los caminos, y el formulario no necesita saber cómo se lo presenta.

Guardar no pasa por la protección: el `onSuccess` de cada anfitrión sigue cerrando directo.

### 2. Web: las piezas se mudan a `apps/web/components/layout/`

`useDiscardGuard` y `DiscardChangesDialog` dejan la carpeta de Actividad porque ahora los usan cinco secciones. Van a `components/layout/`, junto al resto del armado de formularios. Es el mismo lugar que en la app nativa, donde viven `FormScreen` y `useFormExit`.

Cambios a la ventana:

- Usa los textos nuevos `common.discard_changes`, que no nombran ningún formulario.
- Su fondo pasa de `bg-navy/40` al oscurecido común (`bg-scrim`), como pide `overlay-primitives`: un solo scrim en toda la app.
- Suma `placement`: `'panel'` (por defecto, `absolute` dentro del panel, como hoy) y `'page'` (`fixed`, para las páginas completas). Sigue sin portal ni Radix, por el motivo que ya documenta el archivo: un segundo modal de Radix sobre el panel pelea por el foco y los clicks.

### 3. Web, páginas completas: el formulario protege su propio «Cancelar»

En `/cards/new`, `/cards/[id]/edit`, `/accounts/new` y `/accounts/[id]/edit` no hay panel que decida. Ahí el formulario usa la misma protección, con `router.back()` como cierre, y dibuja la ventana con `placement="page"`. En el panel, en cambio, recibe `onClose` del anfitrión y no pregunta por su cuenta. Las páginas de categoría no tienen «Cancelar» propio, así que no suman nada.

### 4. App nativa, pantallas: `useScreenDiscardGuard(dirty)` sobre `usePreventRemove`

Un hook en `apps/mobile/components/layout/use-discard-guard.ts` cubre las tres salidas de una pantalla de `(forms)` con un solo mecanismo:

- «Volver» del encabezado llama a `router.back()`, que es una acción de navegación y pasa por el evento que el hook frena.
- El «Volver» del sistema en Android entra por el mismo camino: el stack nativo no deja que el sistema cierre la pantalla por su cuenta.
- Al deslizar la hoja en iOS: el hook marca la ruta como protegida, el stack de `(forms)` le pasa esa marca a su ruta en el stack de arriba, y ese stack le dice a la hoja que no se cierre. La hoja vuelve a su lugar y avisa el intento, que llega al mismo evento.

Se llama dentro del componente del formulario, no en la pantalla, porque el formulario es quien sabe si hay cambios y cuándo guardó.

Para que guardar no pregunte, el hook devuelve `allowLeave()`. El formulario la llama justo antes de navegar después de guardar. El hook ve la marca y deja pasar la navegación sin preguntar, volviendo a despachar la misma acción. La librería deja pasar esa segunda vez porque marca la ruta como ya revisada para esa acción. Es síncrono, así que el «volver y abrir el detalle» del alta de cuenta conserva el orden.

«Editar tarjeta» ya preguntaba con «Volver» del encabezado. Esa lógica sale de su pantalla y queda en el hook.

### 5. App nativa, paneles: `useDiscardGuard(close)`

Va en el mismo archivo. Tiene la misma forma que el de la web (`requestClose`, `setDirty`), pero pregunta con `Alert.alert` en lugar de una ventana dibujada. Hoy lo usa un solo panel con formulario de editar: la edición de una recurrencia. El `Modal` de React Native desmonta su contenido cuando se oculta, así que al reabrir el formulario arranca de cero.

### 6. Cada formulario calcula sus propios cambios

Cada formulario compara lo que la persona puede cambiar con lo que tenía al abrirse, como ya hacen los de tarjeta y cuenta:

- Los de categoría de la web usan `isDirty` de react-hook-form, que ya compara contra los valores iniciales.
- El de movimientos sigue con el `isDirty` de su hook compartido.
- El alta de recurrencia de la web queda montada entre aperturas y vuelve a sus valores iniciales al cerrarse (`reset`), así que compara contra esos valores.
- La edición de recurrencia de la web también queda montada, y hoy conserva lo editado entre aperturas. Pasa a remontarse en cada apertura (una `key` en `recurrence-detail.tsx`). Así «Descartar» descarta de verdad, y reabrir después de guardar muestra la regla guardada.

### 7. Chequeos que leen el código, con lista de excepciones exacta

Son una prueba por app, con el mismo modelo que la prueba de `Card` y `Button`. Una entrada que ya no corresponde también falla.

- **Web** (`apps/web/lib/__tests__/discard-guard-coverage.test.ts`): todo archivo de `app/`, `lib/` y `components/` que dibuja `<Drawer`, fuera de los primitivos de `components/ui/`, llama a `useDiscardGuard(` o figura en `SHORT_QUESTIONS` con su motivo.
- **App nativa** (`apps/mobile/lib/__tests__/discard-guard-coverage.test.ts`):
  - Toda pantalla de `app/(app)/(forms)/` llama a `useScreenDiscardGuard(`, ella o un componente que importa.
  - Todo archivo que dibuja `<Drawer` o `<BottomSheet`, fuera de `components/ui/`, llama a `useDiscardGuard(` o figura en `SHORT_QUESTIONS`.

Detectan el olvido, que es lo que pasó. No prueban que la protección esté bien conectada: eso lo cubren las pruebas de comportamiento de la web y la prueba manual en el celular.

## Risks / Trade-offs

- [La protección de la app nativa depende de la copia de React Navigation que trae `expo-router` (`preventNativeDismiss`, eventos de cierre cancelado).] → Verificado en las versiones instaladas (`expo-router` 57.0.22, `react-native-screens` 4.26). Una actualización que lo rompa no la detecta ninguna prueba automática; la lista de prueba manual cubre iOS y Android.
- [El oscurecido de la ventana de movimientos se ve un poco más oscuro.] → Es lo que pide `overlay-primitives`.
- [En las páginas completas de la web, el botón «atrás» del navegador y los enlaces no preguntan.] → Está dicho en el spec como divergencia de la plataforma. Son páginas de respaldo.
