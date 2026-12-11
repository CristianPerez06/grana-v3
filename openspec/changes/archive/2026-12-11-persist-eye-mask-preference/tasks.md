# Tareas

## Nativo — que el ojo deje de olvidarse

- [x] 1. Separar el ojo del selector de mes en `apps/mobile/app/(app)/(tabs)/dashboard.tsx`. El
      `key` pasó a `DashboardMonthProvider` y se renombró a `monthKey`; `EyeMaskProvider` dejó de
      existir en el árbol. El mes sigue volviendo al mes actual al perder el foco del tab.
- [x] 2. `EYE_MASKED_KEY` + `getEyeMasked` / `setEyeMasked` en `apps/mobile/lib/preferences.ts`,
      con el patrón exacto de `show_cents`. El TODO de `migrate-ui-prefs-to-db` ahora nombra
      también esta clave.
- [x] 3. `eyeMasked` y `setEyeMasked` expuestos en `apps/mobile/lib/preferences-context.tsx`, que
      ya estaba montado en el layout de la app. `useEyeMask` quedó como un hook que lee de ahí: la
      API que consumen los componentes no cambió, así que no hubo que tocar ninguno de los cinco.
- [x] 4. Enmascarado mientras la lectura asincrónica no resuelve: el estado es `boolean | null` y
      se expone como `eyeMasked ?? true`. De los dos errores posibles, mostrar importes reales por
      un instante es el único que no se puede deshacer. En la práctica la carrera casi no existe:
      este valor viene del dispositivo en milisegundos y los importes vienen de la red.
- [ ] 5. Confirmar en el dispositivo que el ojo responde igual dentro de la pantalla y que el
      estado sobrevive salir del tab y reabrir la app. **Destildada a propósito**: la app nativa
      no se puede correr desde la máquina de desarrollo y el cambio es de presentación, así que el
      merge no esperó por esta prueba. Quedó anotada en `docs/qa/pruebas-pendientes.md`, con los
      pasos y con lo que se juega si está mal.

## Nativo — borrar el enmascarado muerto de Tarjetas

- [x] 6. `apps/mobile/components/cards/CardsMonthHero.tsx` sin `useEyeMask`: los montos se
      formatean directo.
- [x] 7. Lo mismo en `apps/mobile/components/cards/Wallet.tsx` (dos componentes, tres montos).
- [x] 8. Verificado: los `useEyeMask` que quedan están todos en `components/dashboard/`. Esto pasó
      de limpieza a **necesario** — al mover el estado a toda la app, dejar ese código habría hecho
      que Tarjetas empezara a tapar montos sin botón para destaparlos.

## Web

- [x] 9. Verificado que no hace falta cambio de comportamiento, y verificado en el código, no en
      los comentarios: la cookie `eye_masked` se escribe con `maxAge` de un año
      (`apps/web/app/_actions/preferences.ts`), así que sobrevive cerrar el navegador, y el layout
      del dashboard la lee server-side, así que el primer paint ya viene enmascarado. Los tres
      momentos se cumplen hoy.

## Spec

- [x] 10. Delta aplicado a `openspec/specs/dashboard/spec.md`: la regla de persistencia nueva y su
      escenario en el requirement del eye toggle, y la referencia cruzada corregida en el del
      selector de mes. El delta se construyó extrayendo los requirements del spec vivo con un
      script, para no perder ninguno de sus 3 y 5 escenarios al transcribirlos.
- [x] 11. `openspec validate --all --strict`: 35 passed, 0 failed.

## Validaciones

- [x] 12. `pnpm typecheck` y `pnpm typecheck:mobile` pasan.
- [x] 13. `pnpm lint` y `pnpm lint:mobile` pasan.
- [x] 14. `pnpm build` pasa (dev server apagado, verificado antes de correrlo).
- [x] 15. `check:openspec-workflows`, `check:test-timezone`, `check:unarchived` y
      `openspec:validate` pasan. `check:duplicate-deps` no corre en Windows y no aplica: no se
      tocó ningún `package.json` ni el lockfile.

## Cierre

- [x] 16. Change archivado en la branch, antes del merge.
