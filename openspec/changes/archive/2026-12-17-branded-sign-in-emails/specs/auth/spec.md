## ADDED Requirements

### Requirement: Las pantallas de verificación dicen qué hacer si el código no llega

Las pantallas de verificación de código de alta y de recuperación, en web y en la app nativa, SHALL mostrar siempre una línea fija: si en un par de minutos no llegó el mail, revisar la carpeta de spam o pedir otro código con el botón de reenviar. Razón: cuando el envío del mail falla, el servicio de autenticación no se lo dice a la app (capability `sign-in-emails`), así que la pantalla no puede mostrar un error; esta línea es la salida para quien espera un mail que no llega.

La línea SHALL estar en los catálogos i18n y SHALL ser la misma en web y en nativo.

#### Scenario: Pantalla de verificación de alta (web)

- **WHEN** una persona llega a `/signup/verify`
- **THEN** la pantalla muestra la línea sobre qué hacer si el código no llega, junto al botón de reenviar

#### Scenario: Pantalla de verificación de alta (mobile)

- **WHEN** una persona llega a la pantalla `signup-verify` de la app nativa
- **THEN** la pantalla muestra la misma línea

#### Scenario: Pantalla de verificación de recuperación

- **WHEN** una persona llega a la pantalla de verificación de recuperación, en web o en la app nativa
- **THEN** la pantalla muestra la misma línea
