## Why

`AGENTS.md` se carga entero al arrancar cada sesión de agente y cada subagente. Hoy pesa 73,9 KB, y unos 15 KB son la tabla de módulos: varias filas dejaron de ser un índice y repiten reglas que ya están en las specs. La fila de `recurring-movements` sola pesa 5,2 KB, y la de `savings` 2,5 KB. Es la segunda parte del issue #249; la primera, que partió las specs `cards` y `dashboard`, ya está en `main` (#274).

Lo que cambia para quien trabaja en el repo: cada sesión empieza con unos 3.000 tokens menos de contexto ocupado. La app no cambia.

## What Changes

- Cada fila de la tabla de módulos de `AGENTS.md` queda en una línea: el estado, qué es en una frase y en qué specs vive. Una nota sobre la tabla aclara que una fila sin `Specs:` vive en la capability de su mismo nombre.
- Las filas suman specs que hoy no nombra ninguna: `receipt-scan` (transactions), `shared-recurrences` (recurring-movements y shared), `shared-data-access` (shared) y `guidance` (onboarding).
- Se cotejó cada frase de las filas largas contra las specs, y casi todas ya están escritas. Las dos reglas que no figuraban en ninguna spec pasan a la suya antes de borrarlas de la fila:
  - **Ahorro:** el módulo se puede apagar, pero apagarlo solo esconde la pantalla y no toca la plata. Con plata guardada, la persona la sigue viendo y la puede volver a usar.
  - **Recurrencias:** borrar el movimiento que pagaba un vencimiento devuelve ese vencimiento a «Por revisar», venga el borrado de donde venga, y lo garantiza la base de datos.
- El techo de tamaño de `AGENTS.md` en CI baja de 75.000 a **63.000 bytes**. El archivo queda en unos 62.400.

Lo que **no** se hace:

- No se tocan la tabla de principios transversales ni las reglas de trabajo.
- Tampoco se tocan las explicaciones de por qué existe cada regla. Ya se buscaron en las specs y no están en ninguna.
- No se corrige ninguna contradicción encontrada en las specs. Van a `findings.md`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `project-conventions`: el techo de `AGENTS.md` baja a 63.000 bytes. Una fila de la tabla puede omitir `Specs:` cuando vive en la capability de su mismo nombre.
- `savings`: se agrega el requisito de apagar el módulo, que controla la superficie y nunca los números. Tiene tres estados: prendido, apagado, y degradado (apagado con plata adentro).
- `recurring-occurrences`: se agrega el requisito de que borrar un movimiento que resuelve un vencimiento lo reabra por cualquier camino, garantizado en la base.

## Impact

- `AGENTS.md` (y `CLAUDE.md`, que es el mismo archivo): la sección «Modules» y la línea de § Reading specs que nombra el techo.
- `.github/scripts/check-doc-budgets.mjs`: `AGENTS_BUDGET`. También su test, si nombra el número.
- `openspec/specs/savings/spec.md`: una línea en el `Purpose` dice que «sobres» se descartó como modelo. Esa decisión hoy solo está escrita en la fila de `AGENTS.md`.
- No se toca código de la app ni la base.
