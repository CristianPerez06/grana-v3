# receipt-scan Specification

## Purpose
Prueba de concepto para cargar un gasto desde la foto de un ticket, en la web y en la app nativa. La foto se achica, se manda una sola vez a un servicio de lectura externo y vuelve un borrador que completa el formulario de alta. La persona lo revisa y lo guarda ella: nada se guarda solo. Cubre qué campos se completan, cuáles quedan vacíos o resaltados, qué se ve cuando la foto no es un ticket o la lectura falla, y que ni la foto ni la respuesta se guardan ni se registran. En la web, la clave del servicio queda en el servidor de Grana y nunca llega al navegador.

## Requirements

### Requirement: El alta de gasto ofrece escanear un ticket, en la web y en la app nativa

El alta de un movimiento nuevo SHALL ofrecer la acción «Escanear ticket» mientras la pestaña activa es Gasto, en la web (a cualquier ancho) y en la app nativa. La acción MUST NOT aparecer en otras pestañas, al editar un movimiento, ni cuando falta la configuración del servicio de lectura.

En la app nativa, la acción SHALL permitir elegir entre sacar una foto con la cámara o tomar una imagen de la galería. En la web, la acción SHALL abrir el selector de archivos del navegador limitado a imágenes, que en un teléfono ofrece la cámara y la galería.

#### Scenario: El botón aparece en Gasto

- **WHEN** la persona abre Nuevo movimiento y está en la pestaña Gasto
- **THEN** ve la acción «Escanear ticket»

#### Scenario: Elegir la foto (mobile)

- **WHEN** la persona toca «Escanear ticket» en la app nativa
- **THEN** puede elegir entre la cámara y la galería

#### Scenario: Elegir la foto (web)

- **WHEN** la persona toca «Escanear ticket» en la web
- **THEN** se abre el selector de imágenes del navegador
- **AND** en un teléfono ese selector ofrece sacar una foto o elegir una de la galería

#### Scenario: El botón no aparece fuera del alta de gasto

- **WHEN** la persona cambia a Ingreso u otra pestaña, o abre un movimiento existente para editarlo
- **THEN** la acción «Escanear ticket» no se muestra

#### Scenario: Sin configuración no hay botón (mobile)

- **WHEN** la app se compiló sin la dirección del servicio o sin la clave del PoC
- **THEN** la acción «Escanear ticket» no se muestra y el alta funciona como siempre

#### Scenario: Sin configuración no hay botón (web)

- **WHEN** el servidor de la web no tiene configurada la dirección del servicio o la clave del PoC
- **THEN** la acción «Escanear ticket» no se muestra y el alta funciona como siempre

#### Scenario: Cancelar la elección de la foto no cambia nada

- **WHEN** la persona abre la cámara, la galería o el selector de archivos y sale sin elegir una imagen, o niega el permiso
- **THEN** el formulario queda exactamente como estaba y no se manda nada al servicio

### Requirement: En la web, la clave del servicio nunca llega al navegador

En la web, la foto SHALL viajar al servicio de lectura a través del servidor de Grana, que agrega la clave del PoC. La clave MUST NOT llegar al navegador. El servidor SHALL aceptar el pedido solo de una persona con la sesión iniciada en Grana, y MUST NOT guardar ni registrar en el log la foto ni la respuesta.

#### Scenario: Pedido sin sesión (web)

- **WHEN** llega un pedido de escaneo al servidor de la web sin una sesión iniciada
- **THEN** el servidor lo rechaza sin llamar al servicio de lectura

#### Scenario: La clave no está en la página (web)

- **WHEN** alguien inspecciona el código y los pedidos que recibe el navegador
- **THEN** la clave del PoC no aparece en ninguno

### Requirement: La foto se achica, se manda una sola vez y no se guarda

Antes de mandarla, la app (web o nativa) SHALL achicar la foto para que su lado más largo mida 1568 píxeles como máximo, conservando la proporción y la orientación correcta, y MUST NOT agrandar una foto más chica. El tope va sobre el lado más largo de la foto ya enderezada, no sobre el ancho: el lector achica por su cuenta toda imagen que pase de ese lado, así que mandar más píxeles solo hace más lenta la subida. La app SHALL mandar al servicio la foto, la fecha de hoy en Argentina (`getTodayAR()`, nunca el reloj del dispositivo sin zona) y el catálogo de categorías de gasto de la persona identificado por `canonical_name`, con sus nombres y subcategorías activas. La app MUST NOT guardar la foto ni la respuesta del servicio en ninguna de las dos plataformas, y MUST NOT escribir en el log el contenido de la foto ni del borrador.

#### Scenario: Un ticket largo se topea por el alto

- **WHEN** la persona saca una foto vertical de un ticket de 2252 × 4000 píxeles
- **THEN** la foto se manda de 883 × 1568 píxeles

#### Scenario: Una foto chica no se agranda

- **WHEN** la foto elegida mide menos de 1568 píxeles en su lado más largo
- **THEN** se manda con su tamaño original

#### Scenario: Se manda el catálogo propio de la persona

- **WHEN** la persona tiene categorías propias o del hogar además de las del sistema
- **THEN** el pedido incluye todas sus categorías de gasto activas con sus subcategorías activas
- **AND** cada una va identificada por su `canonical_name`

#### Scenario: Nada queda guardado

- **WHEN** termina una lectura, salga bien o mal
- **THEN** la foto y la respuesta no quedan guardadas por la app ni en el movimiento

### Requirement: Mientras lee, el formulario muestra la espera y no se puede usar a medias

Mientras espera la respuesta, la app SHALL mostrar «Leyendo el ticket…» y MUST NOT permitir guardar el gasto, lanzar otro escaneo ni cambiar el tipo de movimiento: las demás pestañas quedan deshabilitadas hasta que la lectura termina, en la web y en la app nativa. La app SHALL esperar hasta 100 segundos; pasado ese tiempo la lectura cuenta como fallida.

#### Scenario: Espera visible

- **WHEN** la persona eligió una foto y el servicio todavía no respondió
- **THEN** ve «Leyendo el ticket…»
- **AND** no puede tocar Guardar ni volver a escanear hasta que termine

#### Scenario: No se puede cambiar de pestaña mientras lee

- **WHEN** la persona eligió una foto y, mientras dice «Leyendo el ticket…», toca Ingreso u otra pestaña
- **THEN** la pestaña no cambia y sigue en Gasto
- **AND** al terminar la lectura el borrador se carga en Gasto y las pestañas vuelven a funcionar

#### Scenario: La espera se corta a los 100 segundos

- **WHEN** el servicio no responde en 100 segundos
- **THEN** la lectura cuenta como fallida y se ve el aviso de fallo

### Requirement: Una lectura buena carga un borrador que la persona revisa antes de guardar

Cuando el servicio responde `ok`, la app SHALL cargar el borrador en el formulario abierto así:

- `total` → Monto.
- `currency` → Moneda, solo si la cuenta elegida opera esa moneda.
- `date` → Fecha.
- `merchant` → Descripción.
- `category` y `subcategory` → Categoría y Subcategoría, buscadas por `canonical_name` en el catálogo de la persona. Una subcategoría sin categoría usa la categoría a la que pertenece.
- `reimbursement.amount` → Reintegro encendido con ese monto, como reintegro pendiente con el destino por defecto del formulario.

El escaneo SHALL reemplazar esos campos aunque la persona ya hubiera escrito algo en ellos, y MUST NOT tocar la cuenta, las cuotas, la recurrencia ni el compartido. Los demás datos del borrador (CUIT, ítems, modo de pago, cuotas) MUST NOT llenar ningún campo. La app MUST NOT guardar el gasto por su cuenta: el borrador cuenta como cambios sin guardar, y el gasto se guarda solo cuando la persona toca Guardar, con las mismas validaciones de siempre.

#### Scenario: Ticket legible

- **WHEN** el servicio lee un ticket de supermercado de $9.299,05 en pesos del 6 de noviembre, de COTO, categoría comida › supermercado
- **THEN** el formulario muestra Monto 9.299,05, Moneda ARS, Fecha 6 de noviembre, Descripción «COTO» y la categoría Comida › Supermercado
- **AND** el gasto no existe hasta que la persona toca Guardar

#### Scenario: Ticket con reintegro

- **WHEN** el ticket trae una línea de reintegro de $1.500 después del total
- **THEN** el Reintegro queda encendido con $1.500, como pendiente
- **AND** el Monto sigue siendo el total cobrado, sin restarle el reintegro

#### Scenario: Ticket en dólares

- **WHEN** el servicio devuelve la moneda USD y la cuenta elegida opera dólares
- **THEN** la Moneda queda en USD con el monto en dólares

#### Scenario: La cuenta no opera la moneda leída

- **WHEN** el servicio devuelve USD y la cuenta elegida opera solo pesos
- **THEN** el Monto y la Moneda no se llenan y la Moneda queda resaltada
- **AND** si el ticket traía reintegro, tampoco se carga, porque está en la misma moneda
- **AND** la app no cambia de cuenta por su cuenta

#### Scenario: Categoría que la persona no tiene

- **WHEN** el servicio devuelve un `canonical_name` que no está en el catálogo de la persona
- **THEN** la Categoría queda vacía

#### Scenario: La cuenta elegida se respeta

- **WHEN** la persona eligió una cuenta antes de escanear
- **THEN** después del escaneo sigue elegida la misma cuenta

### Requirement: Lo ilegible queda vacío y lo dudoso queda resaltado

Un campo que el servicio devuelve vacío o nombra en `unreadable_fields` SHALL quedar vacío. La Fecha es la excepción: SHALL quedar en hoy, como en cualquier alta, y resaltada. Un campo con un aviso de severidad `error` MUST quedar vacío y resaltado. Un campo con un aviso de severidad `warning` SHALL llenarse con el valor leído y quedar resaltado. El resaltado de un campo SHALL desaparecer cuando la persona lo cambia. Si el borrador trae `notes`, la app SHALL mostrarla arriba del formulario hasta que la persona guarde o salga.

#### Scenario: Total ilegible

- **WHEN** el servicio no pudo leer el total
- **THEN** el Monto queda vacío y resaltado, y los demás campos legibles se llenan igual

#### Scenario: Fecha dudosa

- **WHEN** el servicio devuelve una fecha con un aviso porque tiene más de 60 días
- **THEN** la Fecha muestra la fecha leída y queda resaltada
- **AND** al cambiar la fecha el resaltado desaparece

#### Scenario: Reintegro mayor que el total

- **WHEN** el servicio devuelve un reintegro con un aviso porque no es menor que el total
- **THEN** el Reintegro se enciende con el monto leído y queda resaltado

#### Scenario: Nota del servicio

- **WHEN** el borrador trae la nota «El año está borroso, revisalo»
- **THEN** la nota se ve arriba del formulario

### Requirement: Si no es un ticket o la lectura falla, no se completa nada

Cuando el servicio responde `not_receipt`, la app SHALL avisar «No parece un ticket». Cuando responde `failed`, cuando el pedido no llega o responde con un error, o cuando se pasa el tiempo de espera, la app SHALL avisar «No pude leerlo, completalo a mano». En ambos casos el formulario MUST quedar exactamente como estaba antes de escanear, y la persona SHALL poder volver a escanear o cargar el gasto a mano.

#### Scenario: Foto que no es un ticket

- **WHEN** la persona manda la foto de un paisaje
- **THEN** ve «No parece un ticket»
- **AND** ningún campo cambia

#### Scenario: El servicio falla

- **WHEN** el servicio no responde, responde con un error o rechaza la clave
- **THEN** la persona ve «No pude leerlo, completalo a mano»
- **AND** ningún campo cambia y puede seguir cargando a mano
