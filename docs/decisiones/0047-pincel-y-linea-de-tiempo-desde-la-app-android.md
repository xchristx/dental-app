# 0047: Pincel y línea de tiempo del odontograma desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. Ajustes y «Tu sesión» se suman en la [0048](0048-ajustes-y-tu-sesion-desde-la-app-android.md).
- **Cambia:** el alcance de la [0045](0045-odontograma-desde-la-app-android.md). El pincel y la línea de tiempo ya no son solo de la web.

## Contexto

En la 0045 el odontograma de la app quedó sin el pincel y sin la línea de tiempo. En la primera consulta de un paciente nuevo, marcar pieza por pieza es lento: muchas piezas llevan el mismo código, por ejemplo ausentes o sellantes. Y para comparar con una consulta anterior había que abrir la web.

## Decisión

**Pincel.** Un botón «Pincel» junto a Tabla/Gráfico. Al encenderlo, la vista pasa al gráfico y aparece «Marcar con el pincel»:

- Los códigos del catálogo, solo con la abreviatura, separados en hallazgos (rojo) y realizados (azul). Si el código usa grado, se elige el grado.
- **Sin caras** (por ejemplo, Aus): cada pieza que se toca en el gráfico se guarda al instante, con la fecha de hoy. Los toques seguidos no esperan a que termine el guardado anterior, igual que en la web.
- **Por caras** (por ejemplo, C): tocar la pieza abre una hoja desde abajo con las cinco caras grandes (0045) y «Agregar a la pieza N».
- Debajo del gráfico se ve lo último agregado, con «Deshacer». Deshacer anula la **última pieza que se tocó**, aunque los guardados hayan terminado en otro orden.
- Si se toca una pieza sin elegir código: «Elige primero qué vas a marcar.»
- «Terminar», o volver a tocar «Pincel», lo apaga.

**Línea de tiempo.** «Ver la boca al» muestra un chip por cada día con registros, radiografías o examen bucal, del más viejo al más nuevo. El último dice «Hoy». Al elegir un día anterior:

- Los índices, la tabla, el gráfico, el plan («Pendiente al dd/mm/aaaa») y el examen bucal muestran cómo estaba ese día. Es lo mismo que calcula la web, con `registrosAlDia`, `fechasDelOdontograma` y `examenAlDia` de `@dental/core`.
- Es solo para mirar: no se abren piezas, no hay pincel ni botones para tratar o cargar el examen. Un aviso dice «Así estaba el …» y lleva «Volver a hoy».
- Si el pincel estaba encendido, se apaga.

**Detalles de la app:**

- **Chips y no un deslizador**, como en la web. El deslizador de React Native es un módulo nativo (`@react-native-community/slider`) y obligaría a una compilación nueva de EAS. Además, con el dedo es más fácil tocar una fecha que acertarla en una barra.
- **La hoja de caras es un `Modal` de React Native** que sube desde abajo sobre un velo. Es el mismo velo de la web (`bg-black/20`), guardado como el token `veloHoja` en `tema.ts`.
- La ruedita de refrescar arriba del odontograma aparece solo cuando ella tira para refrescar. Con el pincel, cada toque guarda y refresca, y la ruedita no tiene que aparecer cada vez.

## Consecuencias

- No hay código compartido nuevo ni módulos nativos. La app sigue funcionando con la compilación de EAS que ya existe.
- La ficha de Play menciona el pincel y la línea de tiempo.
- De lo que hace la web para atender, a la app ya no le falta nada. Siguen solo en la web los ajustes, que son de la administradora (0045).
