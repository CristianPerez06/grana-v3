# sign-in-emails Specification

## Purpose
Define los mails que Grana manda durante el sign-in —el código para confirmar la cuenta y el código para recuperar la contraseña—: qué dicen, cómo se ven, desde dónde salen, cuándo no se manda nada y qué pasa cuando el envío falla. Los manda Grana, no el servicio de autenticación, para que salgan en español y con el diseño de la app.

## Requirements

### Requirement: Los códigos del sign-in salen en un mail de Grana

El sistema SHALL mandar el código de confirmación de cuenta y el código de recuperación de contraseña en un mail propio de Grana, en lugar del mail del servicio de autenticación. El mail SHALL salir de `Grana <no-responder@mail.heygrana.app>`, y SHALL llevar como dirección de respuesta la casilla del equipo, de modo que si la persona responde, alguien lo lee.

Cada uno de los dos mails SHALL tener su asunto y su texto propios, con el diseño de Grana. El mail SHALL mostrar el código de 6 dígitos de forma que se pueda leer y copiar, y SHALL decir que vence a los 5 minutos. El mail MUST NOT contener ningún link para confirmar la cuenta ni para recuperar la contraseña.

Vale igual para quien se registra o recupera desde la web o desde la app nativa: el mail lo dispara el servicio de autenticación, no la app.

#### Scenario: Alta de cuenta

- **WHEN** una persona se registra con un email nuevo, desde la web o desde la app nativa
- **THEN** recibe un mail de `Grana <no-responder@mail.heygrana.app>` con el asunto y el texto de confirmación de cuenta
- **AND** el mail muestra el código de 6 dígitos y dice que vence a los 5 minutos
- **AND** el mail no tiene ningún link de confirmación

#### Scenario: Recuperación de contraseña

- **WHEN** una persona con cuenta pide recuperar la contraseña
- **THEN** recibe un mail de Grana con el asunto y el texto de recuperación
- **AND** el mail muestra el código de 6 dígitos y dice que vence a los 5 minutos
- **AND** el mail no tiene ningún link

#### Scenario: Reenvío del código

- **WHEN** una persona pide reenviar el código desde una pantalla de verificación, o desde el login con la cuenta sin confirmar
- **THEN** recibe otro mail de Grana con el mismo diseño, del tipo que corresponde a esa pantalla, con el código nuevo

#### Scenario: La persona responde el mail

- **WHEN** una persona responde el mail del código
- **THEN** la respuesta llega a la casilla del equipo, no a `no-responder@mail.heygrana.app`

#### Scenario: El código del mail sirve

- **WHEN** una persona tipea el código recibido en la pantalla de verificación, en la web o en la app nativa
- **THEN** la verificación se comporta como define la capability `auth`

### Requirement: Los mails del sign-in salen en español

Los mails del sign-in SHALL salir en español para toda persona, sin importar el idioma elegido en la app. Razón: el servicio de autenticación no informa el idioma de la persona, y antes de confirmar la cuenta Grana no guarda nada sobre ella. El texto del mail SHALL vivir en los catálogos de mensajes, como el resto del texto que ve la persona, para que sumar otro idioma no requiera reescribir las plantillas.

#### Scenario: Persona con la app en inglés

- **WHEN** una persona con la app en inglés se registra
- **THEN** el mail del código le llega en español

### Requirement: No se manda nada que el servicio no pidió para un email sin cuenta

Si se pide recuperar la contraseña para un email que no tiene cuenta, el sistema MUST NOT mandar ningún mail. La pantalla se comporta igual que con un email registrado (capability `auth`), de modo que nadie puede averiguar qué emails usan Grana.

El sistema SHALL mandar mail solo para los dos tipos de código que Grana usa: confirmación de cuenta y recuperación de contraseña. Un aviso de cualquier otro tipo SHALL contestarse como recibido sin mandar nada.

#### Scenario: Recuperación para un email sin cuenta

- **WHEN** alguien pide recuperar la contraseña con un email que no tiene cuenta
- **THEN** no se manda ningún mail
- **AND** la app navega a la pantalla de verificación igual que con un email registrado

#### Scenario: Aviso de un tipo de código que Grana no usa

- **WHEN** el servicio de autenticación avisa de un código de un tipo que no es confirmación ni recuperación
- **THEN** no se manda ningún mail

### Requirement: Solo el servicio de autenticación puede pedir un mail

El punto del sitio que recibe el aviso del servicio de autenticación SHALL comprobar que el aviso viene de ese servicio, verificando su firma, y SHALL rechazar sin mandar nada cualquier aviso sin firma, con una firma que no corresponde, o con más de 5 minutos de antigüedad. Razón: sin esa comprobación, cualquiera podría usar el dominio de Grana para mandar mails a quien quisiera.

La clave para mandar mails MUST vivir solo en el servidor: MUST NOT llevar el prefijo que la copia al código que descarga el navegador, ni existir en la app nativa.

#### Scenario: Aviso sin firma

- **WHEN** alguien llama al punto del sitio sin la firma del servicio de autenticación
- **THEN** se rechaza el pedido
- **AND** no se manda ningún mail

#### Scenario: Aviso con la firma alterada

- **WHEN** llega un aviso cuya firma no corresponde a su contenido
- **THEN** se rechaza el pedido
- **AND** no se manda ningún mail

#### Scenario: Aviso viejo reenviado

- **WHEN** llega un aviso bien firmado con más de 5 minutos de antigüedad
- **THEN** se rechaza el pedido
- **AND** no se manda ningún mail

### Requirement: Un envío que falla se reintenta sin duplicar el mail y queda registrado

Si el servicio de mails no acepta el envío, el sistema SHALL contestarle al servicio de autenticación con un error que lo haga reintentar. Un mismo aviso recibido más de una vez MUST NOT producir más de un mail. Cuando el envío falla, el sistema SHALL dejarlo registrado en los logs del sitio sin el código ni el email completo de la persona.

El servicio de autenticación no le informa el fallo a la app, a propósito (contestaría distinto según el email tenga o no cuenta). Por eso la app MUST NOT prometer que el mail llegó, y las pantallas de verificación dicen qué hacer si no llega (capability `auth`).

#### Scenario: El servicio de mails falla una vez

- **WHEN** el primer intento de envío falla y el servicio de autenticación reintenta
- **THEN** el reintento manda el mail
- **AND** la persona recibe un solo mail

#### Scenario: El mismo aviso llega dos veces

- **WHEN** el servicio de autenticación entrega el mismo aviso dos veces
- **THEN** la persona recibe un solo mail

#### Scenario: El servicio de mails está caído

- **WHEN** todos los intentos de envío fallan
- **THEN** la persona no recibe mail y la app la deja en la pantalla de verificación como siempre
- **AND** el fallo queda en los logs del sitio, sin el código
