## ADDED Requirements

### Requirement: El bloque del detalle de cuenta confirma y cancela reintegros, igual en web y en la app nativa

El bloque **"Reintegros a confirmar"** del detalle de la cuenta de acreditación SHALL listar los
reintegros pendientes de esa cuenta y SHALL permitir, en **web y en la app nativa**, confirmar y
cancelar cada uno desde ahí, sin ir a «Por revisar». Las dos plataformas SHALL comportarse igual en
todo lo que sigue.

**Filas.** Cada fila SHALL ser la misma que la de la sección "Reintegros a confirmar" de «Por
revisar» en esa plataforma: monto real (por defecto, el estimado) y fecha (por defecto, la del gasto
o hoy) visibles desde el primer momento, **Confirmar** que commitea en su primer toque, y
**Cancelar** con confirmación destructiva. Confirmar reconcilia monto y fecha únicamente, sin
selector de cuenta ni de período.

**Encabezado y pliegue.** El bloque SHALL tener un encabezado con el ícono, el título
(`…pending.title`), el conteo de pendientes (`…pending.count`) y una flecha. Tocar el encabezado
SHALL plegar o desplegar las filas. El bloque SHALL arrancar **desplegado si hay un solo reintegro
pendiente y plegado si hay más de uno**, para que no empuje el historial de la cuenta fuera de la
pantalla. El acento SHALL ser slate, expresado con los tokens de `@grana/ui-tokens`.

**Aviso de éxito.** Confirmar o cancelar con éxito SHALL mostrar, dentro del bloque, un aviso con la
copy de la acción (`…pending.confirmed_success` / `…pending.cancelled_success`) y un control de
cierre (`…pending.close_notice`). El aviso NO SHALL irse por temporizador: queda hasta que la persona
lo cierra o vuelve a actuar. Mientras el bloque está plegado, el aviso no se ve.

**Al resolver el último.** Cuando la cuenta se queda sin reintegros pendientes, el bloque SHALL
desaparecer entero, aviso incluido. Es una decisión tomada: la pantalla no muestra "todo al día" en
este bloque.

**Refresco.** Confirmar o cancelar SHALL refrescar el saldo y el historial de la cuenta, el propio
bloque y el conteo del botón «Por revisar».

Sin reintegros pendientes en la cuenta, el bloque NO SHALL renderizarse.

#### Scenario: Confirmar desde el detalle de cuenta

- **WHEN** la persona abre en la app nativa una cuenta con un reintegro "a cuenta" pendiente de $20.000 y lo confirma indicando $18.000
- **THEN** el reintegro sale del bloque y el saldo de la cuenta aumenta en $18.000
- **AND** el botón «Por revisar» deja de contarlo
- **AND** lo mismo ocurre en la web

#### Scenario: Cancelar desde el detalle de cuenta

- **WHEN** la persona toca "Cancelar" en una fila del bloque y acepta el diálogo destructivo
- **THEN** el reintegro queda cancelado y sale del bloque
- **AND** el saldo de la cuenta no cambia

#### Scenario: Un solo pendiente arranca desplegado

- **WHEN** la persona abre una cuenta con un único reintegro pendiente
- **THEN** el bloque muestra la fila con su monto, su fecha, Confirmar y Cancelar sin tocar nada

#### Scenario: Varios pendientes arrancan plegados

- **WHEN** la persona abre una cuenta con tres reintegros pendientes
- **THEN** el bloque muestra solo el encabezado con "3 pendientes"
- **AND** al tocar el encabezado aparecen las tres filas

#### Scenario: El aviso queda hasta que la persona lo cierra

- **WHEN** la persona confirma un reintegro y en la cuenta quedan otros pendientes
- **THEN** el bloque muestra el aviso de éxito con su control de cierre
- **AND** el aviso sigue visible hasta que la persona lo cierra o vuelve a actuar

#### Scenario: Resolver el último hace desaparecer el bloque

- **WHEN** la persona confirma el único reintegro pendiente de la cuenta
- **THEN** el bloque desaparece del detalle, aviso incluido
- **AND** el saldo de la cuenta ya refleja lo recibido
