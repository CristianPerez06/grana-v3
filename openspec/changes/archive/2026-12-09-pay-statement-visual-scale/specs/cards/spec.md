## MODIFIED Requirements

### Requirement: La pantalla de pago de un resumen es una sola columna, en el orden en que se responde

La pantalla de pago SHALL conservar el diseño actual: una sola columna, con las mismas etiquetas, campos y caja de desglose, todo en una sola tarjeta y sin un título de sección arriba de los campos —la pantalla ya se llama «Pagar resumen»—. Esto vale para web de escritorio, web en el celular y la app nativa. Los cambios SHALL limitarse a los siguientes.

**Orden de los campos.** La pantalla SHALL mostrarlos en este orden:

1. La pregunta de cómo se pagan los dólares, con las opciones «En dólares» / «En pesos» en un selector segmentado en la misma línea, a la medida de la pregunta: chico (`Segmented` `size="sm"`) en el celular y del tamaño normal en la web ancha. Es lo primero, porque de la respuesta depende qué se completa después. En la web ancha la pregunta lleva el monto —«¿Cómo pagás los US$ 7,01 del resumen?»— y reemplaza a la nota de dólares de arriba, que no se muestra. En el celular (web y app) la pregunta va corta, «¿Cómo pagás los USD?», y el monto lo dice la nota de una línea arriba del formulario, «Consumos en dólares: US$ 7,01.». Si el selector no entra al lado de la pregunta, baja a la línea siguiente: nunca se sale del borde.
2. Solo con «En pesos»: la cotización del día, con un campo chico a la derecha de su título y el cálculo `USD × TC` debajo, y el bloque «Impuestos sobre tus consumos en dólares». El bloque empieza por la base en pesos, porque los demás montos se sugieren a partir de ella.
3. El impuesto de sellos sobre pesos, con la etiqueta «Impuesto de sellos» seguida de «ARS» en el gris de las ayudas: el monto en la misma línea que su etiqueta, a cualquier ancho, y los chips de montos sugeridos y «Sin sellos» (antes «No me cobraron sellos») siempre visibles. Los chips sugeridos SHALL ser dos: el monto de la tasa aprendida de la tarjeta, cuando la hay, y después las alícuotas comunes en orden de frecuencia; se muestran de mayor a menor. En la web ancha la etiqueta, los chips y el monto SHALL ocupar un solo renglón —la columna de la pantalla es lo bastante ancha para eso—; donde no entran (el celular, web y app) los chips van en el renglón de abajo, alineados a la derecha bajo el monto. Los chips nunca empujan el campo del monto fuera de su renglón, y el campo es angosto, a la medida de un importe, sin un hueco entre el «$» y los dígitos.
4. «Pagás desde»: un único título para las cuentas de las que sale el dinero —la de pesos y, con «En dólares», también la de dólares—. No nombra la moneda: cada cuenta la dice en su saldo. Cada cuenta va en una fila baja: ícono chico, nombre y banco, y a la derecha el saldo, solo el monto, sin la palabra «disponible», como en el selector de cuenta del alta de movimientos. El título va siempre arriba de las cuentas; en la web ancha las dos cuentas van lado a lado, y en el celular (web y app) una debajo de la otra. El saldo nunca se pisa con el nombre: cuando no entra todo, primero se oculta el banco y después el nombre se corta con «…». Los avisos de saldo negativo van debajo de las cuentas, a todo su ancho.
5. «Monto a pagar», con el total a la derecha del título y la caja de desglose debajo. Con «En dólares», a la derecha van los dos débitos, el de pesos y el de dólares. Mientras falte la cotización no hay total: en su lugar, y en la fila de los dólares del desglose, SHALL decir «Falta la cotización», nunca una raya sin explicación.
6. «Fecha del pago», con la fecha a la derecha del título: el ícono que abre el calendario, la fecha, y los chips «Hoy» y «Ayer», como en el formulario de alta de movimientos. En un teléfono angosto donde no entran, bajan debajo del título: nunca se salen del borde.

**El ciclo en curso.** Va al final de la misma tarjeta, separado por una línea y con su propio título «Ciclo en curso», porque habla del próximo resumen y no de este pago. Sobre las fechas de cierre y vencimiento SHALL haber un único texto de una línea, que nombra el cierre del resumen pagado: «Confirmalas con las de tu resumen del {fecha}». Reemplaza los dos textos de hoy. En la web ancha va en la línea del título de la sección, alineado a la derecha; en el celular, debajo. Cada fecha va pegada a su etiqueta («Cierre», «Vencimiento»), no en la otra punta de la fila.

**Estilo.** Las etiquetas, montos y chips SHALL usar la tipografía de los formularios de Grana (el `Label` del sistema y su escala), no tamaños ni pesos propios de esta pantalla. La pantalla SHALL buscar entrar sin scroll en una pantalla de escritorio.

**Dos escalas.** En el celular (web y app) la pantalla SHALL ser compacta, para entrar con el menor scroll posible: etiquetas de 14 px. En la web ancha SHALL usar la escala del detalle de la tarjeta del que se llega, para que las dos pantallas se lean como una misma app: etiquetas y fechas al tamaño de texto normal (16 px), montos a pagar más grandes y en negrita, chips y ayudas un escalón más grandes, y el mismo aire a los costados que las tarjetas del detalle; arriba y abajo de la tarjeta, un escalón menos, para que la pantalla entre sin scroll.

**El bloque de impuestos sobre dólares.**

- Cada impuesto ocupa una fila baja, con el nombre a la izquierda y el monto editable a la derecha.
- La base en pesos tiene un ícono de información. Al pasar el mouse en web, o al tocarlo en el celular, SHALL mostrar un ejemplo de dónde aparece la base en el resumen: el número entre paréntesis junto a las percepciones.

**Lo que sale.** La pantalla NO SHALL mostrar:

- el aviso «Lo aprendimos de tus pagos…» del sello sobre pesos;
- ningún control para verificar el total contra el saldo del resumen.

#### Scenario: Elegir «En dólares» deja la pantalla como hoy

- **WHEN** el usuario abre el pago de un resumen con dólares y elige «En dólares»
- **THEN** no ve la cotización ni el bloque de impuestos sobre dólares
- **AND** ve el sello sobre pesos, las dos cuentas, el monto a pagar con los dos débitos y la fecha

#### Scenario: Elegir «En pesos» muestra los impuestos sin pasos extra

- **WHEN** el usuario elige «En pesos» en un resumen con dólares
- **THEN** ve la cotización y, debajo, el bloque de impuestos con la base primero, sin tocar nada más ni abrir otro panel

#### Scenario: La fecha del pago se elige con un toque

- **WHEN** el usuario toca «Ayer» junto a «Fecha del pago»
- **THEN** la fecha del pago pasa a ser la de ayer en su zona horaria financiera
- **AND** el ícono de calendario sigue abriendo el selector para cualquier otra fecha

#### Scenario: Sin cotización, el monto dice qué falta

- **WHEN** el usuario elige «En pesos» y todavía no cargó la cotización del día
- **THEN** en lugar del monto a pagar ve «Falta la cotización»
- **AND** si confirma igual, el formulario pide la cotización y no envía el pago

#### Scenario: El ejemplo de la base se pide, no ocupa lugar

- **WHEN** el usuario toca el ícono de información de la base en pesos
- **THEN** ve un ejemplo del renglón del resumen donde aparece la base
- **AND** sin tocarlo, el ejemplo no ocupa lugar en la pantalla

#### Scenario: En la web ancha la pantalla de pago usa la escala del detalle de la tarjeta (web)

- **WHEN** el usuario toca «Registrar pago» en el detalle de una tarjeta, en una pantalla de escritorio
- **THEN** las etiquetas de la pantalla de pago tienen el tamaño del texto normal del detalle, no uno más chico
- **AND** el monto a pagar se destaca en negrita por encima de las etiquetas

#### Scenario: El monto del sello queda en el renglón de su etiqueta

- **WHEN** el usuario ve el impuesto de sellos con sus sugerencias, a cualquier ancho
- **THEN** el campo del monto está en el mismo renglón que «Impuesto de sellos», a la derecha
- **AND** en el celular las sugerencias van debajo, alineadas a la derecha

#### Scenario: El sello entra en un renglón en la web ancha (web)

- **WHEN** el usuario paga un resumen en una pantalla de escritorio
- **THEN** ve en un mismo renglón «Impuesto de sellos», dos montos sugeridos, «Sin sellos» y el campo del monto
- **AND** si la app ya conoce la tasa de la tarjeta, uno de los dos sugeridos es el monto con esa tasa, que es también el que llega completo en el campo

#### Scenario: Las cuentas comparten un solo título (web)

- **WHEN** el usuario elige «En dólares» en una pantalla de escritorio
- **THEN** ve «Pagás desde» y debajo la cuenta en pesos y la cuenta en dólares, lado a lado
- **AND** si el nombre de una cuenta es largo, se corta con «…» antes que pisar su saldo

#### Scenario: Volver lleva a donde se abrió el pago (web)

- **WHEN** el usuario abre «Pagar resumen» desde el detalle de la tarjeta y toca volver
- **THEN** vuelve al detalle de la tarjeta, y el enlace lleva el nombre de la tarjeta
- **AND** si lo abrió desde el resumen, vuelve al resumen
