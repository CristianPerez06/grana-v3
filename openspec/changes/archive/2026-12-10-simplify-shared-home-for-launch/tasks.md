# Tasks

## 1. Card de proyección

- [x] Sacar `OutlookSection` de la home web y dejar la card de deuda a ancho completo
- [x] Borrar `apps/web/app/(app)/shared/(home)/_components/outlook-section.tsx`
- [x] Sacar `OutlookSection` y su `useQuery` de la home nativa
- [x] Borrar `apps/mobile/components/shared/OutlookSection.tsx` y el wrapper `getHouseholdOutlook`

## 2. Lista de movimientos

- [x] Sacar `RecentSectionContainer` de la home web
- [x] Borrar `recent-section.tsx`, `recent-section-container.tsx` y `recent-skeleton.tsx`
- [x] Sacar `RecentSharedList` y su `useQuery` de la home nativa
- [x] Borrar `apps/mobile/components/shared/RecentSharedList.tsx` y el wrapper `getSharedExpenses`

## 3. Skeletons

- [x] `loading.tsx` de la ruta: hero + una tile a ancho completo
- [x] `HogarHomeSkeleton` nativo: sin el placeholder de la lista

## 4. Textos

- [x] Borrar las 12 claves que quedaron sin pantalla, parejas en `es.json` y `en.json`

## 5. Verificación

- [x] La cuenta corriente sigue mostrando su proyección (la derivación no se toca)
- [x] typecheck + lint, web y mobile
- [x] Tests de `householdOutlook` y de `@grana/shared` siguen pasando
- [x] Ninguna clave que el código pide quedó sin traducción
