# Publicar Grana en Google Play

Guía de punta a punta para la primera publicación en Play Store. Complementa a `EAS_SETUP.md`, que cubre la distribución **interna** (APK por link). Esta guía es la Fase 8a de `PROXIMAS_FASES.md` del lado Android.

Las reglas de Google cambian: los plazos, montos y cantidades de esta guía son los vigentes a diciembre de 2026. Ante una diferencia, manda lo que diga la Play Console.

## Estado

| Paso | Estado |
| --- | --- |
| Cuenta de desarrollador | Pendiente |
| Bloqueantes en la app (#266, #267, #268) | Pendientes |
| Perfil de tienda en `eas.json` | Pendiente |
| Prueba cerrada (12 personas × 14 días) | Pendiente |
| Acceso a producción | Pendiente |

## 1. La cuenta de desarrollador

### 1.1 Qué cuenta de Google usar

Una cuenta **dedicada a Grana**, no el Gmail personal de todos los días. Esa cuenta queda como dueña de la app; las personas que trabajen en ella se suman como usuarios con permisos desde *Usuarios y permisos*. Así no se mezcla el correo personal con el de la app, y si un día se delega o se transfiere, se entrega esa cuenta.

### 1.2 Personal u organización

| | Personal | Organización |
| --- | --- | --- |
| Qué pide | Documento de identidad | Empresa constituida + número D-U-N-S (gratuito, tarda semanas) |
| Prueba cerrada obligatoria antes de producción | **Sí**: 12 personas, 14 días seguidos | No |
| Nombre público del desarrollador | El que elijas | El de la organización |

**Decisión:** arrancar con cuenta **personal**. Cuando exista la empresa, se crea la cuenta de organización y se pide a Google la **transferencia de la app** entre cuentas. Se conservan instalaciones, reseñas y el identificador. Lo que nunca cambia es el identificador `ar.com.grana.app` (`app.json` → `expo.android.package`).

### 1.3 Crearla

1. Entrar a <https://play.google.com/console> con la cuenta dedicada.
2. Elegir cuenta **personal** y pagar los **US$ 25** (pago único; hace falta una tarjeta que acepte dólares).
3. Completar las verificaciones: identidad (DNI), teléfono, y un celular Android a través de la app **Play Console**. La de identidad puede tardar días: conviene arrancarla primero.
4. Si la app no cobra nada (ni precio ni compras dentro de la app), la dirección no se muestra en la ficha pública.

## 2. Bloqueantes en la app

Sin estos tres, la revisión de Google rechaza la app:

- **#266** — Borrar la cuenta desde la app y desde una página web. Google lo exige a toda app que permita crear cuenta; la URL se carga en la Play Console.
- **#267** — Política de privacidad en una página pública. La URL se carga en la ficha.
- **#268** — Resuelto en el código: la app ya no lleva la clave del lector de tickets; el servicio exige la sesión de la persona y pone un tope de 5 lecturas por día (spec `receipt-scan`). Falta que el build de tienda se arme sin `EXPO_PUBLIC_RECEIPT_SCAN_KEY` (`EAS_SETUP.md` § 4.1).

No bloquea, pero se nota: los emails con el código de ingreso salen en inglés con el texto de Neon (#217).

## 3. La versión para la tienda (EAS)

Hoy `eas.json` tiene un único perfil, `production`, que genera un **APK** con `distribution: "internal"`. Play no acepta APK para apps nuevas: pide un **AAB** (Android App Bundle).

### 3.1 Perfil `store`

Agregar un perfil aparte y dejar `production` como está, para seguir repartiendo APKs de prueba:

```json
"store": {
  "extends": "production",
  "distribution": "store",
  "android": { "buildType": "app-bundle" }
}
```

> Revisar al implementarlo: `production` tiene `ios.simulator: true`, que no sirve para una tienda. Si el perfil `store` también se va a usar para iOS, ese campo tiene que quedar en `false`.

Build:

```bash
pnpm --filter mobile exec eas build --profile store --platform android
```

### 3.2 La firma

Google firma la app que reciben las personas (**Play App Signing**, obligatorio para apps nuevas). El keystore que EAS ya guarda pasa a ser la **clave de subida**: la que prueba que una versión nueva viene de nosotros. No hay que generar nada nuevo.

### 3.3 Versiones

`cli.appVersionSource: "remote"` + `autoIncrement: true` hacen que EAS suba solo el `versionCode` en cada build. Play rechaza un AAB cuyo `versionCode` no sea mayor que el último subido, así que no hay que tocarlo a mano. La `version` legible (`1.0.0`) sigue viviendo en `app.json`.

### 3.4 Subir

- **La primera subida es manual**: crear la app en la Play Console y arrastrar el AAB a la pista de prueba interna. Google no acepta la primera versión por API.
- **Las siguientes** las puede subir `eas submit`. Para eso:
  1. En Google Cloud, crear una *service account* y bajar su clave JSON.
  2. En la Play Console, *Usuarios y permisos* → invitar el email de la service account con permiso para publicar.
  3. Cargar el JSON en EAS (`eas credentials`), **nunca** en el repo.
  4. Agregar un bloque `submit` en `eas.json` con la pista (`internal`, `alpha`, `production`).

## 4. La ficha en la Play Console

### 4.1 Datos de la tienda

- Nombre (hasta 30 caracteres), descripción corta (80) y descripción larga (4000), en español.
- Ícono de 512×512, imagen destacada de 1024×500 y al menos 2 capturas de teléfono.
- Categoría: **Finanzas**.
- Email de contacto (el de la cuenta dedicada sirve).

### 4.2 Contenido de la app (cuestionarios obligatorios)

- **Política de privacidad**: la URL de #267.
- **Borrado de cuenta**: la URL de #266.
- **Acceso a la app**: un usuario y contraseña de prueba con datos cargados para que la revisión de Google pueda entrar. Sin esto, rechazan. Que sea una cuenta creada para eso, no una real.
- **Anuncios**: no.
- **Clasificación de contenido**: cuestionario de IARC.
- **Público objetivo**: mayores de 18.
- **Seguridad de los datos**: qué datos se recolectan (email, datos financieros que la persona carga, fotos de tickets enviadas al servicio de lectura), si se comparten (con el otro miembro del hogar), si viajan cifrados y si se pueden borrar. Tiene que coincidir con la política de privacidad.
- **Funciones financieras**: Grana registra datos, no mueve dinero, no presta ni invierte. Elegir la opción que corresponda a una app de seguimiento y leer bien la lista: Google es estricto con las apps de finanzas y algunas categorías exigen cuenta de organización.
- **Permisos**: la cámara y las fotos se usan para leer tickets (`app.json` → `expo-image-picker`). Si el lector queda apagado en la versión de tienda (#268), revisar si conviene quitar el permiso de esa versión.

## 5. Las pruebas

1. **Prueba interna**: hasta 100 personas, sin revisión de Google, disponible en minutos. Sirve para comprobar que el AAB instala y anda.
2. **Prueba cerrada** (obligatoria con cuenta personal): **al menos 12 personas** que acepten la invitación y mantengan la app instalada **14 días seguidos**. Se invita por lista de emails o por grupo de Google. Conviene juntar más de 12, porque si alguien se baja antes de tiempo el plazo no se cumple.
3. **Pedir acceso a producción**: se habilita en el panel cuando se cumple lo anterior. Google pregunta cómo se reclutó a las personas, qué comentarios dieron y qué se cambió. La revisión tarda de días a una semana.

## 6. Publicar

- Crear la versión en la pista de **producción** y elegir países (Argentina, como mínimo).
- Se puede liberar de forma **escalonada**, por ejemplo al 20%, y subir al 100% si no aparecen problemas.
- Cada versión nueva pasa por revisión; las siguientes suelen tardar horas.

## 7. Después

- **Transferencia a organización**: cuando exista la empresa, ver 1.2.
- **EAS Update (OTA)**, para correcciones sin pasar por la tienda: Fase 8b de `PROXIMAS_FASES.md`.
- **Builds desde CI**: Fase 8c de `PROXIMAS_FASES.md`.
