## 1. Navegador

- [x] 1.1 Un único pase por sesión compartido por todos los clients que crea `createClient()` en `lib/backend/client.ts`; se descarta al abrir y al cerrar la zona autenticada (`AppQueryProvider`), antes de que lean sus hijos
- [x] 1.2 Tests: dos clients distintos comparten un pase; después de descartar, se pide uno nuevo

## 2. Servidor

- [x] 2.1 Reusar el pase en `lib/backend/server.ts` por sesión, asociado al hash de la cookie de sesión, en memoria y con tope de tamaño
- [x] 2.2 Tests: misma cookie → un pedido; otra cookie → otro pedido; pase por vencer → pedido nuevo

## 3. Cierre

- [x] 3.1 `pnpm verify` en verde y prueba a mano navegando varios minutos sin `429`
- [x] 3.2 Archivar el cambio en la rama
