## 1. Módulo compartido

- [x] 1.1 Crear `apps/mobile/components/layout/form-modal-options.tsx` con `FORM_MODAL_OPTIONS` (`presentation: 'modal'`), `formModalScreenLayout` (`screenLayout` del stack que, solo en iOS y solo para pantallas modales, envuelve en `<TopInsetTakenProvider value>`) y el hook `useCloseForm(fallbackHref)` (`router.back()` si `router.canGoBack()`, si no `router.replace(fallbackHref)`), con un comentario que explique por qué existe cada uno (design.md, decisiones 1, 2 y 4). Verificar con `pnpm typecheck:mobile` en verde.

## 2. Presentación de las diez pantallas

- [x] 2.1 En `apps/mobile/app/(app)/transactions/_layout.tsx`, declarar `index` primero y `new`, `[txId]/edit` y `recurring/new` con `options={FORM_MODAL_OPTIONS}`, con `screenLayout={formModalScreenLayout}`, y actualizar el comentario del layout. Verificar con `pnpm typecheck:mobile`.
- [x] 2.2 En `accounts/_layout.tsx` (`new`, `[id]/edit`), `cards/_layout.tsx` (`new`, `[id]/edit`) y `settings/categories/_layout.tsx` (`new`, `[id]/edit`, `[id]/subcategories/new`), declarar `index` primero y las pantallas con `options={FORM_MODAL_OPTIONS}`, con `screenLayout={formModalScreenLayout}`. Verificar con `pnpm typecheck:mobile`.
- [x] 2.3 En las diez pantallas, pasar `onBackPress={useCloseForm(<href del backLink actual>)}` a `FormScreen`. En `[txId]/edit.tsx` y `recurring/new.tsx`, reemplazar el `canGoBack ? back : …` escrito a mano por el hook. El `backLink` (href y label) no cambia. Verificar con `pnpm typecheck:mobile` y `pnpm lint`.

## 3. Tab bar

- [x] 3.1 Sumar `['[txId]', 'edit']` y `['recurring', 'new']` a `CHROMELESS_SCREENS` en `apps/mobile/components/layout/TabBar.tsx`, con el comentario de por qué (en Android el modal queda dentro del contenedor del tab). Verificado en los tipos de Expo Router: `useSegments()` devuelve `[txId]` con corchetes.

## 4. Test de cableado

- [x] 4.1 Agregar `apps/mobile/lib/navigation/__tests__/form-modal-wiring.test.ts`, que lee el código fuente (mismo enfoque que `lib/recurrences/__tests__/invalidation-wiring.test.ts`). Tiene que fallar si alguna de las diez rutas no está declarada con `FORM_MODAL_OPTIONS` en su layout, si alguna de las diez pantallas no usa `useCloseForm`, si algún layout declara un formulario antes que `index`, o si `CHROMELESS_SCREENS` pierde `['transactions','new']`, `['[txId]','edit']` o `['recurring','new']`. Verificar con `pnpm test` en verde, y confirmar que se pone en rojo al quitar a propósito una de las declaraciones.

## 5. Reorganización tras la QA (decisiones 1 a 3 de design.md)

- [x] 5.1 Mover las secciones a `app/(app)/(tabs)/` y las diez pantallas a `app/(app)/(forms)/`, recalculando los imports relativos. `(app)/_layout.tsx` pasa a ser un `Stack` con `(tabs)` primero y `(forms)` modal, con `unstable_settings.initialRouteName = '(tabs)'`. `(tabs)/_layout.tsx` tiene el `Tabs` y el menú. `(forms)/_layout.tsx` es un `Stack` sin header. Los layouts de sección vuelven a su versión original.
- [x] 5.2 Quitar `formModalScreenLayout` (el inset lo mide `PageHeader`) y las entradas de formularios de `CHROMELESS_SCREENS`.
- [x] 5.3 «Nueva cuenta»: `router.back()` y después `router.push` del detalle. Eliminar tarjeta: `router.dismissTo('/(app)/cards')`.
- [x] 5.4 Reescribir `form-modal-wiring.test.ts` para la estructura nueva: grupos declarados en orden, `(forms)` modal, `initialRouteName`, sin override del inset, las diez pantallas en `(forms)` y ninguna `new.tsx`/`edit.tsx` en `(tabs)`. Actualizar la ruta en `running-balance-wiring.test.ts`. Verificar con `pnpm typecheck:mobile`, `pnpm lint:mobile` y los tests de mobile en verde, y con Metro armando el bundle de iOS.

## 6. Verificación

- [x] 6.1 Correr `pnpm verify` en verde (todo pasa salvo `check:unarchived`, que se pone en verde con el archivo).
- [x] 6.2 Darle al usuario los comandos para levantar la app (Metro y el development build ya instalado; no hace falta recompilar) y una lista de QA para que la corra en iPhone y en Android:
  - las diez pantallas suben desde abajo; en iOS con franja superior y cierre deslizando, en Android a pantalla completa;
  - sin hueco navy arriba del encabezado en iOS, con y sin el aviso de materialización visible;
  - ningún tab bar visible;
  - «← Volver» se puede tocar y, junto con el «Volver» del sistema, cierra y vuelve al origen, sin apilar pantallas;
  - desde el «+» de Inicio el formulario sube sobre Inicio y, al cerrarlo, la pestaña sigue siendo Inicio;
  - guardar vuelve al origen;
  - «Nueva cuenta» termina en el detalle de la cuenta creada;
  - eliminar una tarjeta desde su edición termina en la lista de tarjetas;
  - «Registrar compra» desde el detalle de tarjeta abre el alta con la tarjeta elegida y, al cerrar, vuelve al detalle;
  - el último campo y el botón de guardar quedan sobre el teclado;
  - los pickers de categoría y de cuenta siguen abriendo como panel encima de la hoja.

  La tarea se cierra cuando el usuario confirma la QA.
