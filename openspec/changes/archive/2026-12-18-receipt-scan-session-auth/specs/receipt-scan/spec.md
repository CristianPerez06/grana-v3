## MODIFIED Requirements

### Requirement: El alta de gasto ofrece escanear un ticket, en la web y en la app nativa

El alta de un movimiento nuevo SHALL ofrecer la acción «Escanear ticket» mientras la pestaña activa es Gasto, en la web (a cualquier ancho) y en la app nativa. La acción MUST NOT aparecer en otras pestañas, al editar un movimiento, ni cuando falta la dirección del servicio de lectura. Ninguna de las dos apps necesita una clave para ofrecerla.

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

- **WHEN** la app se compiló sin la dirección del servicio de lectura
- **THEN** la acción «Escanear ticket» no se muestra y el alta funciona como siempre

#### Scenario: Sin configuración no hay botón (web)

- **WHEN** la web se publicó sin la dirección del servicio de lectura
- **THEN** la acción «Escanear ticket» no se muestra y el alta funciona como siempre

#### Scenario: Cancelar la elección de la foto no cambia nada

- **WHEN** la persona abre la cámara, la galería o el selector de archivos y sale sin elegir una imagen, o niega el permiso
- **THEN** el formulario queda exactamente como estaba y no se manda nada al servicio

### Requirement: Si no es un ticket o la lectura falla, no se completa nada

Cuando el servicio responde `not_receipt`, la app SHALL avisar «No parece un ticket». Cuando responde `failed`, cuando el pedido no llega o responde con un error (incluido el rechazo de la sesión), o cuando se pasa el tiempo de espera, la app SHALL avisar «No pude leerlo, completalo a mano». En ambos casos el formulario MUST quedar exactamente como estaba antes de escanear, y la persona SHALL poder volver a escanear o cargar el gasto a mano.

#### Scenario: Foto que no es un ticket

- **WHEN** la persona manda la foto de un paisaje
- **THEN** ve «No parece un ticket»
- **AND** ningún campo cambia

#### Scenario: El servicio falla

- **WHEN** el servicio no responde, responde con un error o rechaza la sesión
- **THEN** la persona ve «No pude leerlo, completalo a mano»
- **AND** ningún campo cambia y puede seguir cargando a mano

## ADDED Requirements

### Requirement: El servicio de lectura atiende solo a personas con la sesión iniciada

Las dos apps SHALL mandar cada pedido de lectura directo al servicio, desde el dispositivo de la persona (el navegador en la web), con la sesión de Grana de la persona. Es el mismo mecanismo en la web y en la app nativa. El servicio de lectura SHALL leer el ticket solo si esa sesión es válida y pertenece a una rama de Neon en la que confía. Ninguna de las dos apps MUST llevar una clave fija del servicio, ni en el código que llega al navegador ni en el paquete de la app nativa. Ninguna app MUST depender de la otra para leer un ticket. El servicio SHALL aceptar pedidos de un navegador solo desde los sitios de Grana, y MUST NOT guardar ni registrar en el log la foto, la sesión ni la respuesta. Un pedido rechazado MUST NOT llegar a leerse ni consumir el tope diario.

#### Scenario: Pedido sin sesión

- **WHEN** llega al servicio de lectura un pedido sin sesión, con una sesión vencida o con una sesión inventada
- **THEN** el servicio lo rechaza sin leer la foto

#### Scenario: Sesión de otra rama

- **WHEN** llega al servicio un pedido con la sesión de una rama de Neon en la que no confía
- **THEN** el servicio lo rechaza sin leer la foto

#### Scenario: Pedido desde otro sitio (web)

- **WHEN** una página de un sitio que no es de Grana intenta mandar un pedido al servicio desde el navegador
- **THEN** el navegador bloquea el pedido

#### Scenario: Ninguna app lleva una clave

- **WHEN** alguien desarma la app nativa publicada o inspecciona el código y los pedidos que recibe el navegador
- **THEN** no encuentra ninguna clave del servicio de lectura

#### Scenario: La app nativa lee sin la web (mobile)

- **WHEN** la web de Grana no responde y la persona escanea un ticket desde la app nativa
- **THEN** la lectura funciona igual

### Requirement: Cada persona tiene hasta 5 lecturas por día

El servicio de lectura SHALL aceptar hasta 5 lecturas por persona por día, contando el día en hora de Argentina: el cupo se renueva a la medianoche de Buenos Aires. Cuenta cada pedido que el servicio acepta, salga la lectura bien, salga `not_receipt` o falle. El día MUST salir del reloj del servicio llevado a hora argentina, nunca de una fecha que mande la app. Pasado el tope, el servicio MUST NOT leer la foto y SHALL responder que se alcanzó el tope. La app SHALL avisar «Ya usaste las 5 lecturas de hoy. Mañana podés escanear de nuevo; mientras tanto, cargá el gasto a mano.», el formulario MUST quedar exactamente como estaba y la persona SHALL poder cargar el gasto a mano. El tope es por persona: SHALL ser el mismo para la web y la app nativa juntas.

#### Scenario: La sexta lectura del día se rechaza

- **WHEN** la persona ya hizo 5 lecturas hoy y escanea otro ticket
- **THEN** ve el aviso de que usó las 5 lecturas de hoy
- **AND** ningún campo cambia y puede cargar el gasto a mano

#### Scenario: El tope suma las dos apps

- **WHEN** la persona hizo 3 lecturas en la web y 2 en la app nativa hoy, y escanea otro ticket en cualquiera de las dos
- **THEN** ve el aviso de que usó las 5 lecturas de hoy

#### Scenario: Una lectura que falla cuenta

- **WHEN** la persona manda la foto de un paisaje y ve «No parece un ticket»
- **THEN** esa lectura cuenta para el tope del día

#### Scenario: El cupo se renueva a la medianoche de Argentina

- **WHEN** la persona usó las 5 lecturas el martes y escanea el miércoles a las 00:05 hora de Buenos Aires
- **THEN** la lectura se hace

#### Scenario: La fecha que manda la app no cambia el día

- **WHEN** un pedido llega con una fecha de hoy distinta a la de Argentina
- **THEN** el cupo se cuenta igual sobre el día de Argentina

## REMOVED Requirements

### Requirement: En la web, la clave del servicio nunca llega al navegador

**Reason**: ya no existe una clave del servicio en ninguna de las dos apps. Lo que ese requisito protegía lo cubre ahora «El servicio de lectura atiende solo a personas con la sesión iniciada», que vale para la web y la app nativa.

**Migration**: el navegador manda la foto directo al servicio, con la sesión de la persona, igual que la app nativa; se borran la ruta `/api/receipt-scan` de la web, `RECEIPT_SCAN_KEY` y `EXPO_PUBLIC_RECEIPT_SCAN_KEY`.
