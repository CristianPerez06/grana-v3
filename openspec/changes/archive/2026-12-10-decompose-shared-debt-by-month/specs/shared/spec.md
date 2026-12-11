# shared Specification Delta

## ADDED Requirements

### Requirement: El saldo entre los miembros se descompone en apertura del mes y movimiento del mes

El sistema SHALL derivar, por moneda y como función pura, la descomposición del saldo de deuda en dos términos: el **saldo de apertura** (la deuda que ya había entrado antes de que el mes corriente empezara) y el **movimiento del mes** (cuánto se movió la deuda durante el mes corriente). El saldo de hoy SHALL seguir siendo el que ya deriva la deuda neta del hogar, sin cambios: la descomposición lo explica, no lo reemplaza.

El saldo de apertura SHALL calcularse **filtrando las filas por fecha** y corriendo sobre ese subconjunto el mismo motor de deuda que deriva el saldo de hoy. Un split SHALL entrar en la apertura cuando su **mes de impacto** es anterior al mes corriente — el mes del `due_date` del período de tarjeta cuando hay uno, y el mes de la fecha del movimiento cuando no lo hay. Una liquidación SHALL entrar en la apertura cuando **su propia fecha** es anterior al mes corriente.

El movimiento del mes SHALL obtenerse **por diferencia** entre el saldo de hoy y el saldo de apertura, nunca por un segundo cálculo independiente: la identidad `apertura + movimiento = hoy` SHALL valer por construcción.

El sistema NO SHALL derivar el saldo de apertura pidiendo la deuda neta a una fecha pasada. La compuerta `asOf` de la deuda decide si ya llegó el mes de impacto de cada gasto, pero no filtra las liquidaciones por fecha, de modo que una fecha pasada devuelve un número plausible y equivocado.

#### Scenario: La apertura considera solo lo que ya había entrado a la deuda

- **WHEN** A pagó un gasto compartido el mes pasado y otro este mes
- **THEN** el saldo de apertura refleja únicamente el del mes pasado
- **AND** el movimiento del mes refleja únicamente el de este mes

#### Scenario: Una liquidación de este mes no borra la deuda que había al cierre del mes pasado

- **WHEN** B le debía `$100 ARS` a A al cierre del mes pasado y se lo pagó este mes
- **THEN** el saldo de apertura sigue diciendo que B le debía `$100 ARS` a A
- **AND** el movimiento del mes refleja el pago
- **AND** el saldo de hoy dice que están al día

#### Scenario: Los tres números cierran

- **WHEN** se deriva la descomposición para una moneda
- **THEN** el saldo de apertura más el movimiento del mes es exactamente el saldo de hoy

#### Scenario: La descomposición se deriva por moneda

- **WHEN** el hogar tiene deuda en ARS y en USD
- **THEN** el sistema deriva una apertura y un movimiento por cada moneda, nunca una suma combinada

#### Scenario: Una cuota de tarjeta entra en el mes de su vencimiento

- **WHEN** existe una cuota compartida comprada hace dos meses cuyo `due_date` cae en el mes corriente
- **THEN** esa cuota no aporta al saldo de apertura
- **AND** sí aporta al movimiento del mes

#### Scenario: Un gasto de contado entra en el mes de su fecha

- **WHEN** existe un gasto compartido en efectivo o débito, sin período de tarjeta, fechado el mes pasado
- **THEN** ese gasto aporta al saldo de apertura y no al movimiento del mes

### Requirement: La card de deuda muestra la descomposición junto al saldo, sin desbordarse

El sistema SHALL mostrar la descomposición del saldo dentro de la misma card que ya contesta "qué se deben hoy", sin agregar una card ni una pantalla. El titular (las iniciales con la flecha, el monto y la frase de quién le debe a quién) SHALL permanecer como está: la descomposición se suma debajo en pantallas chicas y al costado en escritorio.

Cada renglón de la descomposición SHALL llevar **su propia dirección**, porque el movimiento del mes puede ir para el lado contrario que el saldo de apertura. Un renglón cuyo monto es menor a un centavo SHALL decirlo en palabras en lugar de mostrar un cero.

La descomposición SHALL existir **por cada moneda activa** del hogar: cuando el dólar está activo tiene su propia descomposición, y cuando no lo está no se muestra una fila vacía.

El monto de cada renglón NO SHALL desbordar la card: cuando falta ancho, lo que se recorta SHALL ser el rótulo del renglón, nunca la cifra.

La descomposición SHALL vivir en una **superficie propia con un rótulo que la nombre**, y SHALL **cerrar con el saldo de hoy**: debajo de sus dos renglones, separada por una regla, una tercera línea repite el saldo del titular. Esa suma —y no una flecha dibujada— es lo que vincula el bloque con la cifra que explica. Las mismas líneas como texto suelto, al lado de un objeto compuesto como el titular, se leen como una nota al pie extraviada.

Esta card SHALL permanecer anclada a "hoy" y fuera del navegador de mes, y los rótulos de la descomposición SHALL nombrar el mes ("diciembre", "hasta noviembre") en vez de decir "este mes", para que no haya ambigüedad cuando el navegador esté en otro mes.

#### Scenario: En escritorio la descomposición va al costado

- **WHEN** el usuario mira la home de Compartido en una pantalla ancha
- **THEN** la descomposición se muestra al costado del titular
- **AND** la card no crece en alto por mostrarla

#### Scenario: En teléfono y en la app nativa la descomposición se apila

- **WHEN** el usuario mira la home de Compartido en un teléfono o en la app nativa
- **THEN** la descomposición se muestra debajo del titular, apilada

#### Scenario: Cada renglón lleva su dirección

- **WHEN** al cierre del mes pasado A le debía a B, y durante este mes la deuda se movió para el otro lado
- **THEN** el renglón de la apertura muestra la dirección A hacia B
- **AND** el renglón del mes muestra la dirección B hacia A

#### Scenario: Un mes sin movimiento lo dice en palabras

- **WHEN** la deuda no se movió durante el mes corriente
- **THEN** el renglón del mes lo dice en palabras en vez de mostrar un cero

#### Scenario: Un hogar sin dólares no muestra la descomposición en dólares

- **WHEN** el hogar no tiene actividad en dólares
- **THEN** la card no muestra una descomposición en dólares

#### Scenario: La descomposición cierra con el saldo del titular

- **WHEN** el usuario mira la descomposición
- **THEN** debajo de sus dos renglones, separada por una regla, aparece el saldo de hoy
- **AND** ese saldo es el mismo que muestra el titular de la card

#### Scenario: Los rótulos nombran el mes

- **WHEN** el mes corriente es diciembre
- **THEN** los renglones se rotulan "hasta noviembre" y "diciembre", no "este mes"
