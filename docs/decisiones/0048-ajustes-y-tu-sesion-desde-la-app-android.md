# 0048: Ajustes y «Tu sesión» desde la app Android

- **Fecha:** 2026-12-16
- **Estado:** aceptada. La demo y producción en una sola app, con Google, en la [0049](0049-una-app-con-la-demo-y-produccion.md).
- **Cambia:** el alcance de la [0037](0037-app-android-primera-version.md). Los ajustes ya no son solo de la web: la app tiene su pestaña, por ahora solo con «Tu sesión».

## Contexto

Desde la primera versión (0037), la app tenía «Salir» como un ícono arriba a la derecha, en la agenda y en pacientes. En la web, en celular y tablet, la barra inferior tiene Agenda, Pacientes y Ajustes (0009), y «Salir» está en Ajustes, en la sección «Tu sesión», junto al correo de la cuenta.

El ícono suelto tenía dos problemas: un toque por error cerraba la sesión, y no decía con qué cuenta se había entrado.

## Decisión

- **La barra inferior suma «Ajustes»** (ícono de engranaje), como la web en el celular.
- **«Tu sesión»** muestra el correo de la cuenta y el botón «Salir». Al salir, la app vuelve sola a «Entrar» y se borran de la caché los datos de esa cuenta, como antes.
- **Ya no hay ícono de salir** arriba, ni en la agenda ni en pacientes.
- Debajo, un texto dice que los lugares, los horarios de atención, las profesionales y los códigos del odontograma se cambian desde la versión web. Son cosas que la administradora configura una vez y casi no cambian. Pasarlas a la app sería una decisión aparte.

## Consecuencias

- No hay código compartido nuevo ni módulos nativos.
- Se volvieron a tomar las capturas de Play de la agenda y de pacientes, que mostraban el ícono de salir y la barra con dos pestañas.
