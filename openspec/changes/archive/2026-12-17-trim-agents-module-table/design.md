## Context

La tabla de módulos de `AGENTS.md` ocupa 15,3 KB en 23 filas, y el archivo entero 73.864 bytes. Antes de proponer, se cotejó cada frase de las filas contra `openspec/specs/`. Casi todo ya estaba escrito. Este documento registra lo que se decidió con eso.

## Goals / Non-Goals

**Goals:** cada fila en una línea, ninguna regla perdida y el techo de CI bajado al nuevo tamaño.

**Non-Goals:**

- tocar las otras secciones de `AGENTS.md`;
- corregir las contradicciones entre specs que aparecieron al cotejar (van a `findings.md`);
- cambiar el estado declarado de un módulo.

## Decisions

### Qué dice una fila

Una fila dice el estado, una frase de qué es y `Specs: …`. Cuando el módulo vive en una sola capability con su mismo nombre (`auth`, `categories`, `settings`…), la fila omite `Specs:`, y una nota sobre la tabla lo explica. Repetir `Specs: \`settings\`` en la fila `settings` no agrega nada.

Las filas suman las specs de producto que hoy no nombra ninguna:

- `receipt-scan` va en `transactions`;
- `shared-recurrences` va en `recurring-movements` y en `shared`;
- `shared-data-access` va en `shared`;
- `guidance` va en `onboarding`.

Las capabilities transversales no se reparten en filas, igual que hoy las meta: `web-data-access`, `db-access-boundary`, `web-responsive-layout`, `web-date-picker`, `mobile-date-field` y `money-input-calculator`.

### Lo que sale de las filas y no va a ninguna spec

- **Punteros a código:** nombres de funciones (`recurrenceTitle`, `reviewInboxState`, `reviewBackHref`, `attachRuleClassification`, `recurrence_positions_spent`, `subtractPauses`) y archivos (`movement-filters-state.ts`). La regla que implementa cada uno ya está en su spec («una misma decisión», «una sola vez en `@grana/transactions`»…), y el lugar se encuentra con un `grep`. Un nombre de función no es una regla.
- **Números de migración de la era Supabase** (`0063`, `0064`, `0071`, `0075`). Con la mudanza a Neon esas migraciones quedaron en `database/history/` y ya no son el número que se aplica. Las que una spec necesita ya las nombra.
- **Nombres de changes archivados** (`movements-become-activity`, `unify-pending-review`…). Son historia, y el archivo es el lugar donde buscarla.
- **El QA nativo de savings** (13 de 14 casos, con una excepción escrita). Es el registro de una verificación, no una regla, y vive en `docs/qa-savings-nativo.md`.

### Lo que no estaba en ninguna spec y pasa a la suya

- **`savings`: apagar el módulo.** La decisión está tomada (`extract-savings-module`, design §4b) y probada en `packages/savings/src/module-access.ts`, pero **ninguna pantalla la usa**: el módulo está siempre prendido. El requisito lo escribe así: dice qué SHALL pasar cuando se apague, y que hoy no se puede. Escribirlo como algo que ya funciona sería afirmar algo falso.
- **`recurring-occurrences`: un borrado por cualquier camino reabre el vencimiento**, garantizado en la base. Se verificó contra `trg_fn_reopen_occurrence_on_delete` en `database/migrations/0001_baseline.sql`: devuelve la ocurrencia a `pending`, o la borra si no tiene vencimiento o si su regla fue eliminada. Hoy la spec describe las dos puertas, «Deshacer» y «Eliminar», pero no dice que la garantía es de la base.
- **`savings`: «sobres» se descartó como modelo.** Va como una línea en el `Purpose` y no como requisito, porque es una decisión de diseño y no un comportamiento.

### El techo nuevo

El tamaño simulado con las filas nuevas es de 62.261 bytes, más unos 150 de la nota y del texto del techo. `AGENTS_BUDGET` pasa a **63.000**: el tamaño real redondeado al millar de arriba. Si al aplicar el archivo queda por encima de 63.000, primero se revisa qué fila quedó larga, y recién después se ajusta el número.

### Filas propuestas

```
| 1 | `auth` | ✅ Done | Sign-up with a 6-digit email code, sign-in, password recovery and change, session on web and native, on Neon Auth. Specs: `auth`, `profiles` (the bootstrap after sign-in) |
| 5 | `categories` | ✅ Done | System categories and subcategories, the user's own, and household categories both members share |
| 8 | `transactions` | ✅ Done | Income, expenses, transfers, adjustments, currency exchanges and reimbursements; the Actividad list and its filters; loading an expense from a receipt photo (proof of concept). Specs: `transactions`, `movement-form`, `activity`, `movement-detail`, `reimbursements`, `account-detail`, `receipt-scan` |
| 9 | `cards` | ✅ Done | Credit cards: creation, statements, purchases, installments in pesos, statement payment and its reversal. Specs: `cards`, `card-payment`, `card-wallet`, `card-detail` |
| 10 | `recurring-movements` | ✅ Done | Recurring rules and their occurrences: how a rule ends, pausing, confirming, skipping, linking or undoing a payment, and the «Por revisar» screen. Specs: `recurring-rules`, `recurring-occurrences`, `shared-recurrences` |
| 11 | `dashboard` | ✅ Done | Post-login home, the same on web and native: available balance and the month's summary, spending, next month's commitments and the Compartido strip. Specs: `dashboard`, `dashboard-balance`, `dashboard-spending`, `dashboard-commitments` |
| 12 | `onboarding` | ✅ Done | Post-signup wizard (web + mobile), bi-currency by default, gate logic, and inline guidance hints. Specs: `onboarding`, `guidance` |
| 13b | `web-app-shell` | ✅ Done | Web navigation shell: sidebar at `md+`; below `md` it mirrors the native chrome (header, five-slot tab bar, menu sheet) |
| 13c | `route-loading-and-errors` | ✅ Done | Loading and error states per route section, web and mobile, with shared `Spinner` and `RouteError` |
| 13d | `page-header` | ✅ Done | `PageHeader` component (web + mobile) and the canonical page title; no ad-hoc `<h1>` in pages |
| 13e | `overlay-primitives` | ✅ Done | Overlay primitives (web + mobile) with shared contracts: `Drawer`, `Popover`, `Segmented`, `Switch` |
| 14 | `settings` | ✅ Done | Preferences, custom categories and password change from the authenticated area, web and mobile |
| 14b | `spending-by-category` | ✅ Done | «¿En qué se fue?»: the month's spending by category, a dashboard card that opens Actividad filtered |
| 15 | `shared` | ✅ Done (web) | «Compartido»: two-member household, shared expenses split by percentage, debt derived per currency, settlement. Mobile parity deferred. Specs: `shared`, `shared-data-access`, `shared-recurrences` |
| 16 | `savings` | ✅ Done (phases 1 and 2) | «Ahorro e inversión»: setting money aside off the ledger, per currency, and splitting it into purposes; its own route in both apps. Pending: positions (phase 3) |
| 18 | `investments` | 🔜 Future | Investments, built inside `savings`: one data model, not two (`docs/modelo-de-dinero.md` §1) |
```

`schema-base`, `profiles`, `card-networks`, `i18n`, `accounts`, `mobile-app-shell` y `cashflow` quedan como están: ya eran una línea.

## Risks / Trade-offs

- **Un agente pierde el atajo al nombre de una función.** Antes leía `reviewInboxState` en la fila y ahora tiene que buscarlo. Se acepta: la spec dice qué hace la función y un `grep` dice dónde está. Cargar el atajo en cada sesión cuesta más que la búsqueda ocasional.
- **El techo queda con unos 600 bytes de margen.** A propósito: un módulo nuevo cabe y una fila que vuelve a engordar no. Cuando no alcance, se mueve detalle a una spec; el techo no se sube.
