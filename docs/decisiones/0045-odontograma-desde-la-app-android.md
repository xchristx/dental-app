# 0045: Odontograma desde la app Android

- **Fecha:** 2026-12-15
- **Estado:** aceptada. La evolución sin cita llega a la app en la [0046](0046-evolucion-sin-cita-desde-la-app-android.md), y el pincel y la línea de tiempo en la [0047](0047-pincel-y-linea-de-tiempo-desde-la-app-android.md).
- **Cambia:** el alcance de la [0044](0044-anamnesis-y-derivaciones-desde-la-app-android.md). El odontograma (0020 a 0025) ya no es solo de la web.

## Contexto

El odontograma se llena con el paciente en el sillón: ella mira la boca y marca pieza por pieza. Hasta ahora, para eso tenía que ir a la computadora. Con el celular en la mano, la ficha de la app ya tenía todo lo demás menos esto.

## Decisión

- **La ficha del paciente suma un resumen del odontograma**: cuántos hallazgos hay a tratar, el CPO-D y el ceo-d, como en la web. El botón «Abrir odontograma» lleva a la pantalla completa.
- **Pantalla del odontograma**, con las mismas reglas que la web:
  - Los índices CPO-D y ceo-d, de lo vigente (lo ya tratado no cuenta, 0021).
  - **Tabla o gráfico**. Empieza por la tabla, como la web en pantallas angostas: cada fila (la permanente y su temporal) mide 44 px o más y se toca fácil. El gráfico de cinco caras entra a lo ancho del celular. Cada pieza mide unos 23 px y se puede tocar, aunque está por debajo de los 44 px de `docs/diseno.md`; para tocar cómodo está la tabla.
  - El dibujo es el mismo de la web, hecho con `react-native-svg`. Los hallazgos se pintan con rayas rojas y lo realizado en azul. Los colores `odontogramaRojo` y `odontogramaAzul` se suman a `src/tema.ts`, y el test los compara con la web.
  - El plan de tratamiento, con «Tratar» en cada hallazgo.
  - El examen bucal, con «Actualizar»: cada vez que se guarda queda una versión nueva (0024).
- **Pantalla de la pieza**: se abre al tocar una pieza o una fila. Desde una fila de la tabla se elige entre la permanente y la temporal.
  - Lo registrado. Lo tratado se ve tachado, con la fecha y el código con que se trató.
  - «Marcar como tratado»: sugiere el código realizado que se dibuja igual y deja elegidas las caras del hallazgo (0021).
  - «Editar nota», solo quien lo cargó y solo el mismo día (0025).
  - «Anular», con confirmación. Si se anula un tratamiento, su hallazgo vuelve a quedar pendiente.
  - Las radiografías (0023): se agregan y se anulan. Las imágenes se suben a cada Rx desde la cámara o la galería, con el mismo componente que los comprobantes (0043).
- **Agregar un registro** se hace en un formulario a pantalla completa, como en la 0043:
  - El código se elige con un toque, en dos grupos (hallazgos y realizados), o se deja «Ninguno: solo una nota».
  - Las caras se eligen tocando un diente grande o con cinco botones que dicen el nombre de cada cara según la pieza.
  - El grado también se elige con un toque.
  - La nota y la fecha se escriben igual que en los otros formularios.
- **Código compartido**: la lectura del odontograma y sus acciones pasan a `@dental/datos` (0038), y la web queda con envoltorios finos. El catálogo de códigos (0022) sigue solo en Ajustes de la web.

## Lo que queda solo en la web

- **El pincel**, para marcar el mismo código en varias piezas seguidas. En el celular se marca pieza por pieza.
- **La línea de tiempo**, para ver la boca como estaba un día anterior. En el celular se ve solo el estado de hoy.
- **Editar el catálogo de códigos** (0022), que es de la administradora.

## Consecuencias

- No hay módulos nativos nuevos: `react-native-svg` ya venía con los íconos.
- `ArchivosLigados` del celular sirve para las imágenes de una Rx y para los comprobantes de un pago.
- La ficha de Play ya no dice que el odontograma está solo en la web.
- Con esto, la app tiene lo mismo que la web para atender, salvo el pincel, la línea de tiempo, escribir la evolución sin cita y los ajustes.
