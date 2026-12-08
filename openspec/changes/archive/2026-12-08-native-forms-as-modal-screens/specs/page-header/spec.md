## MODIFIED Requirements

### Requirement: El bloque superior (status bar + header) tiene altura constante en mobile

El bloque superior de cada pantalla en `apps/mobile/app/(app)/**` (compuesto por el top safe-area inset y la barra de header renderizada por `PageHeader` o `DashboardHeader`) SHALL tener la misma altura total en todas las pantallas, independientemente de si el header concreto incluye o no un back link.

Para garantizar esta invariante, `PageHeader` y `DashboardHeader` SHALL reservar siempre el slot vertical equivalente a una fila de back link:

- `PageHeader`: cuando `backLink` está ausente, renderiza un `<View className="h-5" />` en lugar de la fila del back link.
- `DashboardHeader`: como no acepta `backLink`, renderiza un `<View className="h-5" />` arriba de la fila título + acciones, ocupando el mismo espacio que tendría la fila del back link en `PageHeader`.

`h-5` (20px) corresponde a la altura natural de un `Text className="text-sm leading-5">← Label</Text>`, que es exactamente lo que renderiza la fila del back link real.

**Excepción: pantallas de crear o editar en iOS.** Una pantalla de crear o editar se presenta como hoja (ver capability `mobile-app-shell`, requirement «Cada pantalla nativa se presenta según lo que la persona hace en ella»). En iOS, esa hoja arranca por debajo de la barra de estado. Su bloque superior SHALL ser solo la barra de header, sin sumar el top safe-area inset: en ese contexto el inset es espacio vacío dentro de la hoja. Fuera de esa excepción, la banda navy de la hoja conserva la misma composición interna (fila de back link + título) que cualquier otro `PageHeader`. En Android esas pantallas ocupan la pantalla completa y la invariante se aplica sin excepción.

El header SHALL obtener esa diferencia **midiendo** el espacio que realmente tiene (`SafeAreaView`), nunca dando por hecho cómo se presentó la pantalla: dentro de la hoja el inset medido es 0, y si la pantalla llegara a ocupar la pantalla completa, el header se corre por debajo de la barra de estado. Forzar el inset a 0 dejó el back link debajo de la hora, sin poder tocarse.

#### Scenario: Pantalla sin back link reserva el mismo espacio que con back link

- **WHEN** un usuario navega de una pantalla A con `<PageHeader title="X" backLink={...} />` a una pantalla B con `<PageHeader title="Y" />` (sin backLink)
- **THEN** la altura total del bloque superior (desde el borde superior del dispositivo hasta el borde inferior de la banda navy) es idéntica en ambas pantallas
- **AND** el título de cada pantalla aparece a la misma posición vertical relativa al borde inferior de la banda navy
- **AND** no hay salto vertical perceptible del contenido scrolleable de la pantalla al alternar entre A y B

#### Scenario: DashboardHeader tiene la misma altura que PageHeader

- **WHEN** un usuario navega entre la pantalla `/dashboard` (que usa `DashboardHeader`) y la pantalla `/transactions` (que usa `<PageHeader title="Movimientos" />`)
- **THEN** la altura total del bloque navy superior es idéntica en ambas pantallas
- **AND** el título "Dashboard" y el título "Movimientos" aparecen a la misma posición vertical

#### Scenario: En iOS, la hoja de un formulario no tiene un hueco arriba del encabezado

- **WHEN** una persona abre «nueva cuenta» en un iPhone con notch o Dynamic Island
- **THEN** la banda navy del encabezado empieza en el borde superior de la hoja, con la fila del back link y el título
- **AND** no hay una franja navy vacía del alto de la barra de estado entre el borde de la hoja y el back link

#### Scenario: El back link de un formulario siempre se puede tocar

- **WHEN** una persona abre cualquiera de las diez pantallas de crear o editar, en iOS o en Android, desde cualquier sección
- **THEN** el «← Volver» del encabezado queda por debajo de la barra de estado (hora, batería, Dynamic Island), nunca superpuesto a ella
- **AND** tocarlo cierra la pantalla
