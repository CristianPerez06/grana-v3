## 1. Lógica compartida

- [x] 1.1 En `@grana/recurrences`, quitar el estado `failed` de `materializationOutcome` (un fallo no se anuncia; lo que quedó por crear de la última corrida que funcionó se conserva) y de `reviewInboxState` (una lectura fallida sin nada guardado es `hidden`). Quitar la clave `review_inbox.aria.failed`. Verificar con los tests del paquete.

## 2. Web y app nativa

- [x] 2.1 Quitar la variante de error del aviso del encabezado (`materialization-notice.tsx` / `MaterializationNotice.tsx`), conservando `RecurrenceFailureNotice` para la pantalla «Por revisar».
- [x] 2.2 Quitar el rótulo «No se pudo leer» y la insignia «!» del botón «Por revisar» en las dos apps.
- [x] 2.3 Reintentar la generación al volver a la app tras un fallo, con el `focusManager` de TanStack en los dos proveedores.
- [x] 2.4 Releer al volver a la app las lecturas de dinero del botón que fallaron (`refetchOnWindowFocus` sólo para una query en error).
- [x] 2.5 Borrar de los dos catálogos las cadenas que dejaron de usarse.

## 3. Red de seguridad

- [x] 3.1 Tests web: el aviso no aparece ante un fallo, la generación se reintenta al volver y no se repite si funcionó, una continuación fallida conserva el aviso; el botón no aparece ante una lectura fallida y vuelve con su número al recuperarse.
- [x] 3.2 Test de paridad: ninguna de las dos plataformas muestra el error en el encabezado, y las dos reintentan al volver.
- [x] 3.3 Correr `pnpm verify`.

## 4. QA manual (la corre el usuario)

- [ ] 4.1 Forzar un fallo de la generación (por ejemplo, sin red al abrir), en web, web a ancho de teléfono y app nativa: no aparece ningún aviso arriba y el encabezado nativo queda igual que sin aviso. Recuperar la red y volver a la app: aparecen los vencimientos.
- [ ] 4.2 Forzar un fallo al leer lo pendiente: el botón «Por revisar» no muestra «!». Al volver a la app con la lectura funcionando, el botón vuelve con su número.
- [ ] 4.3 Con vencimientos atrasados por generar, el aviso «Encontramos N vencimientos anteriores» sigue apareciendo.
