# Tareas

## 1. El cálculo (compartido web + nativo)

- [ ] 1.1 Traer `householdSpendingSplit` y `activeCurrencies` a `packages/shared/src/spending.ts` (el reparto neto por persona, atribuido a quien pagó) y exportarlos desde el índice del paquete
- [ ] 1.2 Tests del reparto: tramos que suman el neto exacto, reparto neto de reintegros, neto negativo sin tramo y porcentajes que no superan el 100%, miembro que ya no está en el hogar que cuenta en el total pero no tiene tramo
- [ ] 1.3 Derivar la comparación mensual en el mismo módulo, no en cada card: mismo porcentaje en web y en nativo, y una sola definición de "no hay con qué comparar"

## 2. Web

- [ ] 2.1 Leer el mes anterior en el contenedor del hero, igual que ya se lee el mes seleccionado, y pasarlo a la card
- [ ] 2.2 La línea de comparación, debajo del titular
- [ ] 2.3 La sección "Quién puso la plata", arriba de "En qué gastaron": barra por miembro, monto y porcentaje, en la moneda del titular; oculta cuando no hay nada que repartir
- [ ] 2.4 El acceso "Ver todos" en el encabezado de "En qué gastaron": deshabilitado, con rótulo visible de pendiente, sin navegación
- [ ] 2.5 Ajustar el skeleton del hero a la altura nueva, para que nada salte al llegar la lectura

## 3. Nativo

- [ ] 3.1 Leer el mes anterior en la pantalla del tab Hogar y pasarlo al hero
- [ ] 3.2 Las tres piezas en `SharedHero`: comparación, "Quién puso la plata" y el acceso deshabilitado con su rótulo
- [ ] 3.3 Ajustar el skeleton del hero nativo a la altura nueva

## 4. Textos

- [ ] 4.1 Claves nuevas en `es.json` y `en.json`: título de la sección, rótulos de comparación (más / menos / igual / sin mes previo), "Ver todos" y el rótulo de pendiente
- [ ] 4.2 Verificar que toda clave usada existe en los dos idiomas, en las dos apps

## 5. Cierre

- [ ] 5.1 `pnpm lint`, `pnpm lint:mobile`, `pnpm typecheck`, `pnpm typecheck:mobile`, `pnpm build` y los tests del paquete `shared`
- [ ] 5.2 Archivar el change y sincronizar el spec maestro en la branch; `pnpm openspec:check` en verde
- [ ] 5.3 QA del usuario: web en ancho de teléfono y escritorio, nativo en device; mes con reintegros, mes sin mes anterior, miembro con neto negativo
