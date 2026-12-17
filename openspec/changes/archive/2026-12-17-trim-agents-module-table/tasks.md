## 1. Reglas que pasan a su spec

- [x] 1.1 Confirmar que el delta de `savings` («Apagar el módulo controla la superficie, nunca los números») coincide con `packages/savings/src/module-access.ts`: tres estados, y en degradado solo leer y volver a usar
- [x] 1.2 Confirmar que el delta de `recurring-occurrences` («Borrar el movimiento que resolvía un vencimiento lo reabre, por cualquier camino») coincide con `trg_fn_reopen_occurrence_on_delete` en `database/migrations/0001_baseline.sql`
- [x] 1.3 Agregar al `Purpose` de `openspec/specs/savings/spec.md` una línea: «sobres» se descartó como modelo

## 2. Tabla de módulos de AGENTS.md

- [x] 2.1 Reemplazar las filas por las de design.md § Filas propuestas. Las siete filas que ya eran una línea quedan como están
- [x] 2.2 Agregar sobre la tabla la nota: una fila sin `Specs:` vive en la capability de su mismo nombre
- [x] 2.3 Releer cada fila vieja contra la nueva y confirmar que lo que se fue está en una spec, o en la lista de design.md § «Lo que sale de las filas y no va a ninguna spec»

## 3. Techo de tamaño

- [x] 3.1 Medir `AGENTS.md` (`wc -c`) y confirmar que queda en 63.000 bytes o menos
- [x] 3.2 Bajar `AGENTS_BUDGET` a `63_000` en `.github/scripts/check-doc-budgets.mjs`
- [x] 3.3 Cambiar «**75 KB**» por «**63 KB**» en § Reading specs de `AGENTS.md`

## 4. Verificación

- [x] 4.1 `pnpm check:doc-budgets`, `pnpm openspec:check` y `pnpm verify` pasan
- [x] 4.2 Repetir la medición de contexto por sesión (`sessions.py`) y anotar cuánto bajó — `AGENTS.md` pasó de 73.864 a 62.468 bytes (−11.396). A la razón medida antes (unos 19.000 tokens para 73,9 KB), son unos 2.900 tokens menos por sesión. La medición real solo es posible con sesiones nuevas, que cargan el archivo nuevo
