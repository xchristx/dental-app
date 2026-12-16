# 0049: Una sola app Android con la demo y producción, y entrar con Google

- **Fecha:** 2026-12-16
- **Estado:** aceptada
- **Cambia:** de la [0037](0037-app-android-primera-version.md), que la app de Play se conecte solo a la demo y que Google se haga después con un cliente OAuth de Android y `signInWithIdToken`. La [0030](0030-produccion.md) sigue igual: Google está configurado solo en producción.

## Contexto

La app de Play se pensó para el portafolio, conectada a la demo. Pero la dentista también la quiere usar en el consultorio, con sus pacientes reales, y en producción se entra con Google (0030). En la demo, Google no sirve: no hay invitaciones, así que solo diría que la cuenta no tiene acceso.

Había dos caminos: dos compilaciones (la de Play con la demo y otra de producción, instalada aparte) o una sola app con los dos ambientes. Se eligió una sola app: una ficha de Play, una compilación que mantener, y quien revisa la app en Google sigue entrando como demo.

## Decisión

**Dos ambientes en la misma app:**

- «Entrar como demo» entra a la demo (`dental-app-demo-sa`), con datos inventados.
- «Entrar con Google» y el correo y la contraseña entran a la cuenta del consultorio (`sifel-prod`).
- Hay un cliente de Supabase por ambiente, cada uno con su sesión guardada aparte en el celular. La app recuerda a qué ambiente se entró la última vez. Las consultas y acciones usan el cliente del ambiente activo sin saber cuál es.
- Al salir se borra la caché, así que los datos de un ambiente no se ven en el otro.
- En Ajustes, «Tu sesión» dice cuándo se está en la demo.
- La pantalla de entrar sigue el orden de la web: la demo, Google y el correo.
- Si a una compilación le falta un ambiente en las variables, la app no muestra sus botones. En desarrollo, los dos ambientes apuntan al Supabase local.

**Google por el navegador, no nativo:**

- `signInWithOAuth` con `skipBrowserRedirect`, y `WebBrowser.openAuthSessionAsync` de `expo-web-browser` abre la página de Google en una pestaña del navegador del sistema (Custom Tabs).
- Google vuelve a `sifel://auth/callback` con un código, y `exchangeCodeForSession` lo cambia por la sesión (PKCE). El código no sirve sin lo que la app guardó al empezar, así que otra app que lea el enlace no puede entrar con él.
- `+native-intent` evita que Expo Router busque una pantalla con ese enlace.
- Usa el mismo cliente OAuth web que ya tiene producción. No hace falta un cliente de Android ni el SHA-1 de las firmas (desarrollo, EAS y Play App Signing), y se puede probar antes de tener la app en Play Console.
- Una cuenta de Google sin invitación ve el mismo mensaje que en la web.
- El selector de cuentas nativo de un toque queda descartado por ahora: pide un cliente OAuth de Android por cada firma y solo se puede probar con la app ya en Play Console.

## Consecuencias

- `expo-web-browser` es un módulo nativo nuevo: hay que hacer otra compilación de EAS.
- En el panel de Supabase de producción hay que agregar `sifel://auth/callback` a las Redirect URLs (produccion.md, paso 2.3; play-store.md, paso 1.4). Lo hace el autor.
- Las variables de EAS cambian: la URL y la clave de producción, las de la demo y `EXPO_PUBLIC_GOOGLE_HABILITADO`. Desaparece `EXPO_PUBLIC_ES_DEMO` (play-store.md, paso 1.3).
- La política de privacidad y la descripción de Play dicen que la app también entra a las cuentas reales de los consultorios. La sección de seguridad de los datos de Play ya declaraba la información de salud.
- Al cambiar dónde se guarda la sesión, quien ya tenía la app instalada tiene que volver a entrar una vez.
- Entrar con Google no se puede probar contra el Supabase local, que no tiene Google. Se prueba con la compilación `preview` contra producción.
- El modo sin conexión (PowerSync) sigue pendiente.
