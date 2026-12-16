# 0037: Primera versión de la app Android, en Play Store

- **Fecha:** 2026-12-15
- **Estado:** aceptada. Agendar y guardar el celular del paciente se suman en la [0039](0039-agendar-desde-la-app-android.md). La demo y producción en una sola app, con Google, en la [0049](0049-una-app-con-la-demo-y-produccion.md).
- **Cambia:** el orden de la fase 2 de la [0001](0001-stack.md). La app Android sigue siendo Expo, pero la primera versión no trae PowerSync ni el modo sin conexión.

## Contexto

La 0001 planeó la fase 2 como una app Android con Expo y PowerSync, que funcione sin conexión. El autor quiere tener la app en Play Store para su portafolio antes de que el modo sin conexión esté listo. Se evaluó envolver la PWA en una Trusted Web Activity, pero se prefirió empezar la app nativa de verdad, que es la que va a quedar.

## Decisión

- **`apps/mobile`** (`@dental/mobile`): Expo SDK 58 con Expo Router, React Native 0.88 y React 19.3.0 (la misma versión que la web, así no hay dos React en el monorepo).
- **En línea, sin PowerSync todavía.** La app habla directo con Supabase, como la web (0017), con las consultas compartidas de `@dental/datos` (0038). RLS y las reglas de Postgres valen igual que desde la web. PowerSync y el modo sin conexión quedan para una versión siguiente; el modelo ya está preparado (0003).
- **La versión de Play Store se conecta a la demo** (`dental-app-demo-sa`). Tiene «Entrar como demo», así cualquiera la prueba sin cuenta, también quien la revisa en Google. Producción queda para después, con su propio perfil de compilación. La dentista sigue usando la PWA de producción.
- **Alcance de la primera versión:**
  - Entrar como demo, o con correo y contraseña.
  - Agenda del día, con todas las citas de todos los lugares y flechas para moverse entre días.
  - Detalle de la cita en una hoja inferior: «Llegó», «Confirmó», «No asistió», cancelar y deshacer, con las mismas reglas de la web (`estadosSiguientes`, 0005 y 0013). «Enviar recordatorio» abre WhatsApp con el mensaje escrito (`mensajeRecordatorio`).
  - Pacientes con búsqueda y una ficha básica: edad, celular (llamar o WhatsApp), cómo suele llegar y sus citas.
  - Agendar, reagendar, editar, historia clínica, odontograma, pagos, archivos y ajustes se siguen haciendo desde la web.
- **Paquete:** `com.chrisreactdev.sifel`, por «Chris React Dev», el nombre del autor en Play Console. No se puede cambiar después de la primera subida.
- **Compilación con EAS**, con perfiles en `apps/mobile/eas.json`: `development`, `preview` (APK para instalar a mano) y `demo` (AAB para Play). EAS guarda la clave de subida. Las variables `EXPO_PUBLIC_*` se cargan en el panel de expo.dev por ambiente, como las de Netlify.
- **Interfaz:** los tokens de `docs/diseno.md` en `apps/mobile/src/tema.ts`, con un test que los compara con `apps/web/src/globals.css`. Estilos con `StyleSheet` (sin NativeWind, para no sumar otra capa de compilación). Fuentes Geist y Newsreader de `@expo-google-fonts`. Íconos de `phosphor-react-native`, importados uno por uno.
- **Google login, después.** En la app nativa necesita un cliente OAuth de tipo Android con el SHA-1 de la firma de Play y `signInWithIdToken`. Para la demo no hace falta.

## Consecuencias

- Play exige, para una cuenta personal nueva, una prueba cerrada con 12 testers durante 14 días antes de publicar en producción. Mientras tanto, la prueba interna da un enlace para compartir. Los pasos están en [`docs/operacion/play-store.md`](../operacion/play-store.md).
- La política de privacidad se publica con la web, en `/privacidad.html`.
- Lo que la app Android no hace todavía se hace en la web, con la misma cuenta.
- Las carpetas `android/` e `ios/` se generan (`expo prebuild`) y no van al repositorio.
