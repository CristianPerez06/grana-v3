## Why

La spec `dashboard` dice cómo carga cada bloque del Inicio, pero cuenta «cuatro bloques» y deja afuera «¿En qué se fue?», aunque el Inicio tiene cinco (issue #282). Mientras tanto las dos apps lo cargan distinto: en la app nativa el título y las pestañas Egresos / Ingresos se ven desde el principio y solo la dona y el ranking esperan; en la web la card entera es un esqueleto, así que aparece de la nada en vez de irse llenando. Quien lea la spec hoy no sabe cuál de las dos es la correcta.

## What Changes

- «¿En qué se fue?» carga como «Cuánto gastaste» y Compromisos, en las dos apps: el título, la bajada y las pestañas Egresos / Ingresos se ven desde el primer momento (las pestañas, sin responder hasta que llegan los datos) y solo la dona y el ranking son esqueleto.
- El encabezado del esqueleto sigue el modo elegido: si la persona pasa a Ingresos y la card vuelve a cargar, ve «De dónde vino» con Ingresos marcado, no el título de Egresos.
- La web corrige su esqueleto para igualar a la nativa, y la carga de la página entera en la web suma este bloque (hoy aparece de golpe abajo).
- El lector de pantalla anuncia la carga de este bloque con un texto propio, igual en las dos apps. Hoy la web lo tiene escrito a mano y la nativa no anuncia nada.
- El requisito de carga del dashboard deja de contar bloques: los nombra, para que no vuelva a quedar viejo cuando se sume uno.

No se cambia cómo se ve la card con datos, ni su estado vacío, ni su estado de error. Tampoco se toca la carga de los otros cuatro bloques.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `dashboard`: el requisito «Las secciones del dashboard renderizan su estado de carga como skeleton shape-matched» suma «¿En qué se fue?», deja de contar bloques y agrega su esqueleto y su texto de carga.

## Impact

- Web: el esqueleto de la card en `apps/web/app/(app)/dashboard/_components/spending-overview-container.tsx` y la carga de ruta en `apps/web/app/(app)/dashboard/loading.tsx`.
- Nativa: `apps/mobile/components/dashboard/CategorySpendingOverviewSkeleton.tsx` y quien lo usa (`SpendingOverviewContainer.tsx`).
- Textos: una clave nueva `transactions.spending.loading` en `packages/i18n-messages/src/es.json` y `en.json`.
- Sin cambios en la base, en las lecturas ni en los paquetes compartidos.
