## Why

Al abrir la app, si la generación de vencimientos falla, aparece pegado al encabezado el aviso «No
pudimos actualizar tus vencimientos — Puede que falte alguno. Volvé a intentar», con «Reintentar».
Y si no se pueden leer los vencimientos o los reintegros pendientes, el botón «Por revisar» muestra
un «!» rojo en lugar del número. Los dos se perciben como ruido: la persona no puede hacer nada útil
con ellos y el resto de la app funciona (issue #258).

## What Changes

- El encabezado deja de mostrar avisos de error, en web (también a ancho de teléfono) y en la app
  nativa. Sus notificaciones aparecen sólo cuando la información se cargó bien.
- Si la generación de vencimientos falla, no se muestra nada. El sistema vuelve a intentarla sola
  cuando la persona vuelve a la app (la pestaña vuelve a estar a la vista en web; la app vuelve al
  frente en la nativa). Antes, en web, el único reintento era recargar la página.
- Si una lectura de lo pendiente falla y no hay nada guardado, el botón «Por revisar» no aparece,
  igual que mientras carga. Se vuelve a leer al volver a la app, y el botón reaparece con su número.
  Si ya había un número leído, se conserva.
- El aviso «Encontramos N vencimientos anteriores para revisar» sigue igual, también si la corrida
  siguiente falla: su «Mostrar los siguientes» sirve de reintento.
- Consecuencia aceptada: mientras algo falla, el encabezado se ve igual que el de alguien sin
  pendientes.

Fuera de alcance: los avisos de error dentro de la pantalla «Por revisar» («No pudimos leer tus
vencimientos», «Esta lista puede estar desactualizada»), que no están en el encabezado.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `recurring-occurrences`: cambia la decisión de que un fallo se anuncie en el encabezado — en la
  materialización y en el botón «Por revisar» (web y nativo).
- `activity`: la referencia al «estado de falla» del botón pasa a decir que, si su lectura falla,
  no aparece.

## Impact

- `@grana/recurrences`: `materializationOutcome` y `reviewInboxState` pierden su estado `failed`.
- `apps/web` y `apps/mobile`: el aviso del encabezado y el botón «Por revisar» pierden su variante de
  error; el proveedor de la generación reintenta al volver a la app; las lecturas del botón se
  releen al volver si fallaron.
- `@grana/i18n-messages`: se borran las cadenas que sólo usaban esos estados.
