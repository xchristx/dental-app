# 0043: Pagos y archivos desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. Anamnesis y derivaciones llegan a la app en la [0044](0044-anamnesis-y-derivaciones-desde-la-app-android.md).
- **Cambia:** el alcance de la [0042](0042-evolucion-desde-la-app-android.md). Los presupuestos, los pagos (0026), el recibo (0028) y los archivos (0027, 0029) ya no son solo de la web.

## Contexto

Ella cobra en el consultorio, con el celular en la mano. En papel anotaba el pago en la planilla y el paciente firmaba. En la web, el recibo por WhatsApp reemplaza esa firma (0028), pero desde la app no se podía registrar el pago ni mandar el recibo.

Con las radiografías pasa lo mismo: se las mandan por WhatsApp o les saca una foto en el momento. Subirlas desde la computadora es un paso de más.

## Decisión

- **La ficha del paciente suma «Pagos» y «Radiografías y fotos»**, con las mismas reglas que la web:
  - Presupuestos con total, pagado y saldo. La planilla va en filas. El saldo anterior de cada fila es el actual de la de arriba, así que en el celular solo va el actual.
  - Registrar pago, ajuste y nuevo presupuesto se abren como formularios a pantalla completa, con el botón fijo encima del teclado, como «Agendar» (0039).
  - Los montos se escriben con el teclado numérico, con «Bs» delante.
  - Las fechas se escriben como día/mes/año y son de hoy por defecto (0039).
  - Anular un presupuesto o un archivo pide confirmación, como en la web.
- **El recibo** se abre al guardar un pago, o desde el N.º de la planilla:
  - El PDF es el mismo de la web: `pdfDelRecibo` pasa a `@dental/core` (pdf-lib no depende del navegador).
  - Se guarda en el caché de la app y se abre el menú de compartir de Android (`expo-sharing`). Ella elige WhatsApp y el chat.
  - Android no deja mandar un archivo y un texto juntos a un chat. Por eso el mensaje con el saldo va aparte, con «Escribirle» (`wa.me` con el número del paciente).
- **El comprobante** de un pago con QR o transferencia (0029) se adjunta desde el recibo: con una foto o desde la galería, sin formulario.
- **Radiografías y fotos** se suben desde la cámara o la galería (`expo-image-picker`):
  - Se achican a 2000 px de lado mayor y se pasan a JPEG 0,85 (`expo-image-manipulator`), como en la web.
  - Desde el celular no se suben PDF; eso queda en la web.
  - La galería usa el selector de fotos de Android, que no pide permiso. La cámara sí lo pide.
  - El plugin bloquea el micrófono: no se graban videos, y así Play no pide declararlo.
- **La demo no sube archivos** (`permite_archivos`, 0027). La app muestra el mismo aviso que la web.
- **La lógica es la misma de la web.** Pasan a `@dental/datos` (0038):
  - la lectura de pagos y archivos;
  - las acciones de presupuesto, pago, ajuste, subir y anular, con los mensajes de los errores de Postgres;
  - `datosDeRecibo`.
  Cada app prepara el archivo antes de subirlo: la web con un canvas y la app con `expo-image-manipulator`.

## Consecuencias

- **Hay cuatro módulos nativos nuevos:** `expo-image-picker`, `expo-image-manipulator`, `expo-file-system` y `expo-sharing`.
  - El cliente de desarrollo del emulador se vuelve a compilar.
  - El APK o AAB que ya está en Play no los tiene, así que hay que hacer una compilación nueva con EAS.
- La ficha de Play cuenta lo de los pagos y los archivos. En «Seguridad de los datos» se declaran fotos e información financiera.
- Anamnesis, derivaciones, odontograma y ajustes siguen en la web.
