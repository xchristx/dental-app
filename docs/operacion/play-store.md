# App Android en Google Play: guía paso a paso

Cómo se compila la app de `apps/mobile` y cómo se sube a Play (decisiones [0037](../decisiones/0037-app-android-primera-version.md) y [0049](../decisiones/0049-una-app-con-la-demo-y-produccion.md)). Los pasos de los paneles (expo.dev y Play Console) los haces tú; el repositorio solo tiene la configuración.

> La app de Play tiene **dos ambientes** (0049): «Entrar como demo» usa la demo (`dental-app-demo-sa`), y «Entrar con Google» o el correo usan producción (`sifel-prod`). Quien revisa la app en Google entra a la demo; la dentista, a producción.

## 0. Probar en tu computadora

1. Copia `apps/mobile/.env.example` a `apps/mobile/.env.local` y completa la clave publicable del Supabase local (sale en `pnpm exec supabase status`).
2. `pnpm db:start`, y abre el emulador de Android (Android Studio → Device Manager).
3. `pnpm --filter @dental/mobile android`: compila la app de desarrollo, la instala en el emulador y abre Metro. La primera vez tarda varios minutos.

Desde el emulador, la computadora es `10.0.2.2`, por eso `.env.example` usa `http://10.0.2.2:54321`. En desarrollo, la demo y la cuenta apuntan los dos al Supabase local. El Supabase local no tiene Google: el botón se puede ver con `EXPO_PUBLIC_GOOGLE_HABILITADO=true`, pero entrar con Google se prueba contra producción, con la compilación `preview` (paso 2).

Dos cosas que pasan en Windows:

- Si la compilación falla con `ninja: error: manifest 'build.ninja' still dirty after 100 tries`, es CMake 3.22 con las rutas largas de pnpm. Instala CMake 3.31 desde Android Studio (SDK Manager → SDK Tools → CMake) y agrega a `apps/mobile/android/local.properties` la línea `cmake.dir=C\:\\Users\\<tú>\\AppData\\Local\\Android\\Sdk\\cmake\\3.31.6`. Para el emulador alcanza con compilar una arquitectura: `./gradlew assembleDebug -PreactNativeArchitectures=x86_64` dentro de `apps/mobile/android`. EAS compila en Linux y no tiene este problema. `npx expo prebuild` borra y vuelve a crear la carpeta `android/`: después hay que volver a escribir `local.properties`.
- La versión de desarrollo pide permiso para «dispositivos cercanos»: es para encontrar Metro. Hay que aceptarlo. La versión de Play no lo pide.

## 1. Expo y EAS (una sola vez)

1. Crea una cuenta en <https://expo.dev/signup>. Puede ser la cuenta de Google de Sifel (produccion.md, paso 0.1).
2. Desde `apps/mobile`:

   ```sh
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   `init` crea el proyecto en expo.dev y te muestra un `projectId`. Como la configuración está en `app.config.ts`, agrégalo a mano:

   ```ts
   extra: { eas: { projectId: '<el id>' } },
   owner: '<tu usuario de expo>',
   ```

3. En expo.dev → el proyecto → **Environment variables**, crea estas variables para los ambientes **preview** y **production**, con visibilidad **Plain text** (son públicas, como en Netlify):

   | Variable | Valor |
   |---|---|
   | `EXPO_PUBLIC_SUPABASE_URL` | La URL de **producción** (la misma que `VITE_SUPABASE_URL` de producción en Netlify) |
   | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | La clave publicable de producción |
   | `EXPO_PUBLIC_GOOGLE_HABILITADO` | `true` |
   | `EXPO_PUBLIC_DEMO_SUPABASE_URL` | La URL de la **demo** (la misma que `VITE_SUPABASE_URL` de la demo en Netlify) |
   | `EXPO_PUBLIC_DEMO_SUPABASE_PUBLISHABLE_KEY` | La clave publicable de la demo |
   | `EXPO_PUBLIC_DEMO_EMAIL` | `demo@ejemplo.test` |
   | `EXPO_PUBLIC_DEMO_PASSWORD` | La de `supabase/seed.sql` |

   El ambiente **production** de EAS es el que usa el perfil `demo` de `eas.json` (el nombre quedó de la primera versión: esa compilación tiene los dos ambientes).

4. En el panel de Supabase de **producción**, en **Authentication → URL Configuration → Redirect URLs**, agrega `sifel://auth/callback` (produccion.md, paso 2.3). Es la vuelta de Google a la app. El cliente OAuth de Google Cloud no cambia.

## 2. Probar una compilación en tu celular

```sh
npx eas-cli@latest build -p android --profile preview
```

Al terminar, EAS da un enlace (y un código QR) para descargar el APK. Ábrelo en el celular y permite instalar desde esa fuente. Revisa que «Entrar como demo» funcione contra la demo en línea, y que «Entrar con Google» con tu cuenta te lleve a los datos de producción. Después de probar, toca «Salir» en Ajustes.

## 3. La compilación para Play

```sh
npx eas-cli@latest build -p android --profile demo
```

- La primera vez, EAS pregunta si genera la clave de subida (*keystore*): di que sí. EAS la guarda; puedes descargar una copia en expo.dev → **Credentials** y guardarla en tu gestor de contraseñas.
- El resultado es un `.aab`. Descárgalo desde el enlace que da EAS.
- `versionCode` lo sube EAS solo en cada compilación (`autoIncrement`).

## 4. Play Console (la primera vez)

1. En <https://play.google.com/console>, **Crear app**:
   - Nombre: **Sifel · Agenda dental**
   - Idioma predeterminado: Español (Latinoamérica) – es-419
   - App, gratuita.
2. **Prueba interna → Crear versión**. Acepta **Firma de apps de Play** y sube el `.aab`. Nombre de la versión: `1.0.0 (1)`. Notas: «Primera versión: agenda del día, estados de las citas, recordatorios por WhatsApp y pacientes».
3. En **Testers**, crea una lista con tu correo y copia el enlace para unirse. Con ese enlace ya la instalas desde Play.
4. **Contenido de la app** (Panel → Configurar tu app). Respuestas:
   - **Política de privacidad:** `https://sifel-demo.netlify.app/privacidad.html`
   - **Acceso a la app:** elige **«Toda o parte de la funcionalidad está restringida»** (hay que entrar) y explica: «En la pantalla de entrada, toca "Entrar como demo". No hace falta usuario ni contraseña».
   - **Anuncios:** no tiene anuncios.
   - **Clasificación del contenido:** cuestionario, categoría «Utilidad, productividad, comunicación u otra». Todo «No».
   - **Público objetivo:** 18 años o más.
   - **Seguridad de los datos:**
     - Recopila datos: sí. Se transmiten cifrados: sí. Se pueden borrar: sí (pedido por correo).
     - Información personal → **Dirección de correo electrónico** (administración de la cuenta) y **Nombre** y **Número de teléfono** (funcionalidad de la app: los pacientes que carga la usuaria). No se comparten con terceros. Son obligatorios para usar la app.
     - Información de salud → **Información de salud** (funcionalidad de la app: historia clínica).
     - Información financiera → **Otra información financiera** (funcionalidad de la app: los pagos de los pacientes que registra la usuaria).
     - Fotos y videos → **Fotos** (funcionalidad de la app: radiografías y comprobantes de pago). En la demo no se suben.
   - **Apps de salud:** marca que la app gestiona historias clínicas para profesionales de la salud. No es un dispositivo médico.
   - **Apps gubernamentales / financieras / noticias:** no.
5. **Ficha de Play Store** (Crecimiento → Presencia en Play Store):
   - **Descripción breve** (máx. 80): `La agenda de una dentista que atiende en varios consultorios, en un solo lugar.`
   - **Descripción completa:**

     ```text
     Sifel es la agenda de una dentista que atiende en varios consultorios.

     • Todas tus citas de todos los lugares en un solo día, con un color por lugar.
     • Agenda una cita o un bloqueo tocando un horario libre. Te avisa si queda poco tiempo para trasladarte o si choca con otra cita.
     • Reagenda una cita cuando el paciente pide otro día o no vino, o corrige una hora mal escrita.
     • «Llegó», «Confirmó» o «No asistió» en un toque, con la hora real de llegada.
     • Si alguien llega tarde, te dice a quién atrasa y le avisas por WhatsApp.
     • Antes de atender ves sus alergias, y al terminar anotas qué se hizo.
     • Anamnesis con antecedentes, alergias y medicamentos, y quién te lo derivó o a quién lo derivaste.
     • Odontograma con la tabla o el gráfico de cinco caras: marca hallazgos y tratamientos pieza por pieza o con el pincel en varias piezas seguidas, y mira cómo estaba la boca en una consulta anterior. Con el plan de tratamiento y los índices CPO-D y ceo-d.
     • Recordatorios por WhatsApp con el mensaje ya escrito.
     • Tus pacientes con búsqueda, su celular y cómo suelen llegar. Agrega uno nuevo en un momento.
     • Presupuestos y pagos en cuotas, con el saldo siempre a la vista. El recibo en PDF se manda por WhatsApp.
     • Radiografías y fotos del paciente, desde la cámara o la galería.

     Para probarla, toca «Entrar como demo»: verás pacientes inventados, que vuelven a empezar cada día. Si tu consultorio ya usa Sifel, entra con tu cuenta de Google.
     ```

   - **Ícono:** `apps/web/public/iconos/icono-maskable-512.png` (512 × 512, Play le pone las esquinas).
   - **Gráfico de funciones:** `apps/mobile/tienda/grafico.png` (1024 × 500). Se regenera con `node tienda/generar.mjs` desde `apps/mobile`.
   - **Capturas de teléfono:** las de `apps/mobile/tienda/capturas/` (del emulador, con los pacientes inventados del seed).
   - **Categoría:** Medicina. **Correo de contacto:** el de la cuenta de Sifel.

## 5. Pasar a producción

Las cuentas personales creadas después de noviembre de 2023 necesitan una **prueba cerrada con al menos 12 testers que sigan inscritos 14 días seguidos** antes de pedir acceso a producción.

1. **Prueba cerrada → Crear pista**, sube el mismo `.aab` (o uno nuevo) y agrega una lista con los correos de los testers (amigos, colegas, la dentista). Cada uno se une con el enlace e instala la app.
2. Pasados los 14 días, en el Panel aparece **Solicitar acceso a producción**. Google pregunta cómo se probó la app; responde con lo que cambió gracias a los testers.
3. Con el acceso aprobado, **Producción → Crear versión** con el `.aab` y envíala a revisión.

Mientras tanto, el enlace de la prueba interna o cerrada sirve para mostrar la app en el portafolio.

## 6. Versiones siguientes

1. Sube `version` en `apps/mobile/app.config.ts` (`1.0.0` → `1.1.0`).
2. `npx eas-cli@latest build -p android --profile demo`.
3. Sube el `.aab` a la pista que corresponda, o usa `npx eas-cli@latest submit -p android --profile demo` (necesita una cuenta de servicio de Google Cloud con acceso a Play Console; se configura una vez en expo.dev → Credentials).
