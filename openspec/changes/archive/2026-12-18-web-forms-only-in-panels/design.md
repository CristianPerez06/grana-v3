## Context

La motivación está en `proposal.md`. Hoy, en `apps/web`:

- Hay 8 carpetas de rutas de crear o editar: `accounts/new`, `accounts/[id]/edit`, `cards/new`, `cards/[id]/edit`, `settings/categories/new`, `settings/categories/[id]/edit`, `settings/categories/[id]/subcategories/new` y `activity/[txId]/edit`. Todas menos `accounts/new` y `cards/new` tienen `layout.tsx` y `loading.tsx` propios.
- Algunos formularios viven **dentro** de esas carpetas y los importan los paneles: `create-account-form`, `edit-account-form`, `create-category-form`, `edit-category-form` y `create-subcategory-form`. Los de tarjeta ya viven junto a su panel.
- Siete formularios más `MovementForm` reciben `variant: 'page' | 'drawer'`. La rama `page` solo la usan las páginas: incluye la salida `pageExit` que sumó #303, el `router.back()` después de guardar y la vuelta por `?from=`.
- Siete lugares del código llevan a esas páginas: el lápiz del detalle de cuenta (un `<a>` mientras carga el panel), el menú de fila de cuenta (`router.push` si falta el provider), «Editar» de un movimiento (`router.push` si no hay panel), «Cargar límite», «+ Agregar moneda», «Crear cuenta» del estado vacío y un `revalidatePath('/accounts/new')`.
- `lib/nav.ts` esconde la barra inferior en `/(new|edit)$/`.

En cuanto a las monedas: la app tiene `(tabs)/accounts/[id]/currency.tsx`, su skeleton y dos mutators. La web tiene dos server actions de monedas que nadie llama. `@grana/accounts` tiene `addCurrencyToAccount` y `deactivateCurrencyFromAccount`, y `@grana/validation` tiene `addCurrencySchema`.

Restricción: a `AGENTS.md` le quedan unos 86 bytes antes del tope de 63 KB.

## Goals / Non-Goals

**Goals:**

- Que en la web no quede ninguna ruta de crear o editar, y que cada entrada abra su panel.
- Borrar lo que solo existía para las páginas y para la gestión de monedas.
- Sumar un chequeo que impida volver atrás.

**Non-Goals:**

- Las pantallas `(forms)` de la app nativa no cambian.
- No hay migración: `account_currencies.is_active` queda, igual que las lecturas que lo respetan.
- Las páginas de pagar un resumen, cambiar la contraseña y saldar una deuda no se tocan.

## Decisions

**1. Las direcciones viejas responden 404, sin redirecciones.** Alcanza con borrar las carpetas: Next responde «no encontrado» solo. Eran páginas de respaldo que nadie comparte, y una redirección dejaría viva en `next.config.ts` una dirección muerta.

**2. Los formularios se mudan junto a su panel y pierden su versión de página.** Los destinos son:

- `accounts/new/_components/create-account-form.tsx` → `accounts/_components/create-account-form.tsx`
- `accounts/[id]/edit/_components/edit-account-form.tsx` → `accounts/_components/edit-account-form.tsx`, porque lo usan el panel de la lista y el del detalle
- `settings/categories/new/_components/create-category-form.tsx` → `settings/categories/_components/create-category-form.tsx`
- `settings/categories/[id]/edit/_components/edit-category-form.tsx` → `settings/categories/_components/edit-category-form.tsx`
- `settings/categories/[id]/subcategories/new/_components/create-subcategory-form.tsx` → `settings/categories/[id]/subcategories/_components/create-subcategory-form.tsx`
- `activity/[txId]/edit/_components/edit-chrome.tsx` se borra: solo la usaba la página.

La prop `variant` desaparece de los siete formularios y de `MovementForm`, y cada rama queda en su lado de panel. Se va también lo que solo leía la página, como `pageExit`, la vuelta después de guardar y cualquier dato del contexto de edición que ningún panel lea.

**3. «Crear cuenta» del estado vacío reutiliza `CreateAccountButton`**, igual que la billetera de tarjetas reutiliza `AddCardButton`. El contenedor ya tiene las instituciones y se las pasa. Solo la copia del encabezado responde a `?nuevaCuenta=1`, mediante una prop booleana nueva que el encabezado enciende. Así, llegar con ese enlace nunca abre dos paneles.

**4. Mientras `useEditAccountDrawer()` es `null`, el lápiz de la cuenta es un botón deshabilitado**, y la rama `<a href>` se va. El menú de fila sigue abriendo el panel de la lista y pierde su rama `router.push`: la lista siempre monta el provider.

**5. «Cargar límite» llama a `useEditCardDrawer().openEdit`.** El detalle siempre monta `EditCardDrawerProvider`; si faltara, el botón queda deshabilitado. En la app, `CardLimitPanel` suma un `Button` que abre `/(app)/cards/[id]/edit`, la pantalla de `(forms)`. La pantalla le pasa la misma acción que usa el lápiz del encabezado, así la dirección queda escrita en un solo lugar.

**6. «Editar» de un movimiento se muestra solo cuando su edición puede abrir.**

- **Web:** `canEdit && edit != null && editCategories != null`. El servidor ya devuelve `edit = null` para reintegros y saldadas. `goEdit` queda en `onEdit`.
- **App:** un predicado puro, `isEditableWithMovementForm(type)`, en `@grana/movement-form`. Devuelve falso para `reimbursement` y `settlement`. Lo usan el `canEdit` del detalle nativo y el `buildMovementEditContext` de cada app, que hoy repiten esa condición a mano.

Una sola regla con tres lectores, porque `AGENTS.md` prohíbe las copias sincronizadas a mano.

**7. La gestión de monedas se borra de punta a punta, y la columna queda.** Se borran:

- La pantalla nativa, su skeleton, la píldora de entrada y `canAddCurrency`, en las dos apps.
- La entrada `['accounts', 'currency']` de `LOAD_SCREENS`.
- Los mutators nativos y las server actions web.
- Las dos mutations de `@grana/accounts` con sus tests.
- `addCurrencySchema` y su tipo, junto con su fila en el README de `@grana/validation`.
- Las claves de i18n que solo usaban ellas. Antes de borrar cada una se busca en las dos apps y en los paquetes.

`account_currencies.is_active` queda: puede haber filas viejas en `false`, y sacarla pediría una migración que este cambio no necesita.

**8. El chequeo es un test de vitest en `apps/web/lib/__tests__/`, con el mismo enfoque que el de cobertura de descarte.** Tiene dos partes:

- Recorre `apps/web/app` y falla ante cualquier carpeta llamada `new` o `edit`.
- Parsea con TypeScript cada `.ts` y `.tsx` de `apps/web/{app,components,lib}`, sin los tests. Falla ante cualquier literal de texto o de plantilla que empiece con `/` y cuya ruta termine en `/new` o `/edit`, con o sin query string.

En los dos casos nombra el archivo y el literal. Leer literales, en vez de llamadas, atrapa por igual `href`, `router.push`, `redirect` y `revalidatePath`. Los comentarios no cuentan.

**9. `lib/nav.ts` pierde el patrón `/(new|edit)$/`, y su test, los cuatro casos `…/new`.** El `LOAD_SCREENS` nativo pierde `['accounts', 'currency']`. El comentario que dice que las dos listas se espejan sigue siendo cierto.

**10. En `AGENTS.md`, la regla se suma a la línea de descarte que ya existe** y no ocupa una línea nueva, para entrar en el tope de 63 KB: «**A create/edit form opens in a panel on web, never a page (spec `web-app-shell`), and asks before discarding unsaved changes**…».

## Risks / Trade-offs

- [Una cuenta vieja con una moneda faltante o desactivada pierde la única forma de volver a agregarla] → Antes de aplicar, la persona corre en Neon una consulta de solo lectura que lista esas cuentas. Si aparece alguna, se frena y se decide antes de borrar.
- [El chequeo marca un texto legítimo que termina en `/new`, como una ruta de API] → Hoy no existe ninguno; se verificó al escribir el chequeo. Si aparece, se suma a una lista de excepciones con su motivo.
- [Sacar la rama `page` de `MovementForm` (unas 15 ramas `isDrawer`) rompe el panel] → Cada rama queda en su lado de panel, que es el que se usa hoy. Los tests del formulario y del panel corren en `pnpm verify`.

## Migration Plan

No hay migración de datos. Se despliega con el merge de siempre, y para volver atrás alcanza con revertir el commit squasheado.
