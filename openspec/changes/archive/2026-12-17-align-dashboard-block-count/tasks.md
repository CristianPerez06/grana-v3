## 1. Cotejar contra el código

- [x] 1.1 Confirmar que web (`dashboard-content.tsx`) y nativo (`(tabs)/dashboard.tsx`) muestran los cinco bloques en el mismo orden
- [x] 1.2 Confirmar que los componentes nombrados en la regla de nombres existen con el mismo nombre en las dos apps, y que `SpentThisMonthSection` y `HeroSection` no existen

## 2. Hallazgos, validar y archivar

- [x] 2.1 Anotar en `findings.md` que el requisito de esqueletos de carga de `dashboard` cuenta «cuatro bloques» y no dice cómo carga ¿En qué se fue?
- [x] 2.2 `pnpm openspec:validate` pasa con el change activo
- [x] 2.3 Archivar: aplicar los deltas a `mobile-app-shell` y `dashboard`, y mover la carpeta a `archive/`
- [x] 2.4 Buscar en `mobile-app-shell` y `dashboard` que no quede un conteo de bloques fuera del requisito de composición y del de esqueletos
- [x] 2.5 `pnpm openspec:check` pasa
